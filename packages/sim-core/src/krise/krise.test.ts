import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { anwenden, befehl } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { krisenFehler } from './befehle.ts';
import {
  alleOptionenEntschieden,
  dispoRahmen,
  type KrisenEingang,
  krisenSchritt,
  krisenStufeIndex,
  krisenStufeVon,
  krisenZustand,
  pflichtenImMonat,
  rueckstaende,
} from './eskalation.ts';
import { krisenOptionen } from './optionen.ts';
import { KRISEN_STUFE_NUMMER, KRISEN_STUFEN, OPTION_IDS, STANDARD_PRIORITAET } from './typen.ts';

const welt = weltMit(MPB_GILT);
let basis: Spielstand;
beforeAll(() => {
  basis = standMitDarlehen(welt, 24);
});

/** Stand mit dem Girokonto auf `giroCent` (Korrekturbuchung). */
function mitKonto(s: Spielstand, giroCent: number): Spielstand {
  return bucheSofort(s, { art: 'KORREKTUR', betragCent: giroCent - s.konten.giroCent });
}

describe('Stufen (02 §2.17, 03 O-08)', () => {
  it('Tabellentest: Kern GRUEN bis SCHWARZ entspricht Oberfläche 0 bis 4, das Lauf-Ende ist eigener Endzustand', () => {
    expect(KRISEN_STUFEN.map((s) => KRISEN_STUFE_NUMMER[s])).toEqual([0, 1, 2, 3, 4]);
    expect(KRISEN_STUFEN).toEqual(['GRUEN', 'GELB', 'ORANGE', 'ROT', 'SCHWARZ']);
  });

  const eingang = (e: Partial<KrisenEingang>): KrisenEingang => ({
    reichweiteHundert: null,
    giroCent: 1_000_000,
    dispoRahmenCent: 600_000,
    unterReserve: false,
    rueckstand: false,
    bankStatus: 'NORMAL',
    ...e,
  });

  it('Schwellen: ab 6 Monaten GRÜN, 3 bis 6 GELB, darunter ORANGE; Rückstand ROT; Kündigung SCHWARZ', () => {
    expect(krisenStufeVon(eingang({ reichweiteHundert: 600 }))).toBe('GRUEN');
    expect(krisenStufeVon(eingang({ reichweiteHundert: 599 }))).toBe('GELB');
    expect(krisenStufeVon(eingang({ reichweiteHundert: 300 }))).toBe('GELB');
    expect(krisenStufeVon(eingang({ reichweiteHundert: 299 }))).toBe('ORANGE');
    // Dispo (Rahmen im Eingang): ein kleiner Teil ist GELB, über der Hälfte ORANGE (02 §2.17).
    expect(krisenStufeVon(eingang({ giroCent: -1 }))).toBe('GELB');
    const halbe = Math.floor((eingang({}).dispoRahmenCent * 5_000) / 10_000);
    expect(krisenStufeVon(eingang({ giroCent: -halbe }))).toBe('GELB');
    expect(krisenStufeVon(eingang({ giroCent: -(halbe + 1) }))).toBe('ORANGE');
    expect(krisenStufeVon(eingang({ giroCent: -700_000 }))).toBe('ROT');
    expect(krisenStufeVon(eingang({ rueckstand: true }))).toBe('ROT');
    expect(krisenStufeVon(eingang({ bankStatus: 'KUENDIGUNG' }))).toBe('SCHWARZ');
    expect(krisenStufeVon(eingang({ unterReserve: true }))).toBe('GELB');
  });

  it('Property: je schlechter die Reichweite (und das Konto), desto nie niedriger die Stufe', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5000 }),
        fc.integer({ min: 0, max: 5000 }),
        fc.integer({ min: -2_000_000, max: 5_000_000 }),
        fc.boolean(),
        (a, b, giro, reserve) => {
          const [gut, schlecht] = a >= b ? [a, b] : [b, a];
          const g = krisenStufeVon({
            reichweiteHundert: gut,
            giroCent: giro,
            dispoRahmenCent: 600_000,
            unterReserve: reserve,
            rueckstand: false,
            bankStatus: 'NORMAL',
          });
          const s = krisenStufeVon({
            reichweiteHundert: schlecht,
            giroCent: giro,
            dispoRahmenCent: 600_000,
            unterReserve: reserve,
            rueckstand: false,
            bankStatus: 'NORMAL',
          });
          expect(krisenStufeIndex(s)).toBeGreaterThanOrEqual(krisenStufeIndex(g));
        },
      ),
    );
  });
});

describe('Rückstände nach Zahlungspriorität (02 §2.17)', () => {
  const pflichten = { BANK: 75_000, WEG: 30_000, FINANZAMT: 10_000, VERSORGER: 5_000, DL: 8_000 };

  it('der letzte Gläubiger der Reihenfolge bleibt zuerst offen', () => {
    const r = rueckstaende(10_000, pflichten, STANDARD_PRIORITAET, 1, [], 400 as never);
    expect(r).toEqual([
      { gl: 'DL', betragCent: 8_000, seit: 400 },
      { gl: 'VERSORGER', betragCent: 2_000, seit: 400 },
    ]);
  });

  it('wer das Darlehen ans Ende stellt, gerät bei der Bank in Rückstand', () => {
    const prio = ['LEBEN', 'WEG', 'FINANZAMT', 'VERSORGER', 'DL', 'BANK'] as const;
    const r = rueckstaende(10_000, pflichten, prio, 1, [], 400 as never);
    expect(r).toEqual([{ gl: 'BANK', betragCent: 10_000, seit: 400 }]);
  });

  it('Summe der Rückstände gleich dem Fehlbetrag (Property), keine negativen Beträge', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2_000_000 }),
        fc.integer({ min: 1, max: 8 }),
        (ueber, monateRot) => {
          const r = rueckstaende(ueber, pflichten, STANDARD_PRIORITAET, monateRot, [], 400 as never);
          expect(r.reduce((a, x) => a + x.betragCent, 0)).toBe(ueber);
          for (const x of r) expect(x.betragCent).toBeGreaterThan(0);
        },
      ),
    );
  });

  it('Kein Fehlbetrag, keine Rückstände; `seit` bleibt erhalten', () => {
    expect(rueckstaende(0, pflichten, STANDARD_PRIORITAET, 1, [], 400 as never)).toEqual([]);
    const r = rueckstaende(
      1_000,
      pflichten,
      STANDARD_PRIORITAET,
      1,
      [{ gl: 'DL', betragCent: 1, seit: 390 as never }],
      400 as never,
    );
    expect(r[0]?.seit).toBe(390);
  });

  it('Pflichten des Monats aus dem Journal: Rate Bank, Hausgeld WEG', () => {
    const p = pflichtenImMonat(
      {
        journal: [
          { art: 'ZINS_DARLEHEN', betragCent: -500, monat: 400 as never, saldoNachCent: 0 },
          { art: 'TILGUNG', betragCent: -250, monat: 400 as never, saldoNachCent: 0 },
          { art: 'HAUSGELD_UMLAGEF', betragCent: -100, monat: 400 as never, saldoNachCent: 0 },
          { art: 'GEHALT', betragCent: 9_000, monat: 400 as never, saldoNachCent: 0 },
        ],
      },
      400 as never,
    );
    expect(p.BANK).toBe(750);
    expect(p.WEG).toBe(100);
  });
});

describe('Krisenautomat im Spiel', () => {
  it('ein gesundes Spiel bleibt ohne Krisenzustand (kein Eintrag, kein Hash-Unterschied)', () => {
    const s = monate(mitKonto(basis, 20_000_000), welt, 6);
    expect(s.krise).toBeUndefined();
    expect(krisenZustand(s).stufe).toBe('GRUEN');
  });

  it('knappe Reserve: GELB mit Eintrag im Verlauf, kein Pop-up (Nachricht ohne Stopp)', () => {
    const knapp = {
      ...mitKonto(basis, 400_000),
      einstellungen: { ...basis.einstellungen, reserveSchwelleCent: 5_000_000 },
    };
    const s = monate(knapp, welt, 1);
    expect(s.krise?.stufe).toBe('GELB');
    const k = Object.values(s.posteingang).filter((n) => n.code === 'KRISE_STUFE');
    expect(k.length).toBeGreaterThan(0);
    expect(k.every((n) => !n.stoppt)).toBe(true);
  });

  it('Dispo über der Hälfte ist ORANGE, über dem Dispo ROT mit Rückstand (R-04, INV-29), je Monat eine Stufe', () => {
    const minus = mitKonto(basis, -(Math.floor(dispoRahmen(basis) / 2) + 100));
    const m = minus.uhr.monat;
    const erste = krisenSchritt(minus, m).neu;
    expect(erste.stufe).toBe('GELB');
    expect(krisenSchritt({ ...minus, krise: erste }, (m + 1) as never).neu.stufe).toBe('ORANGE');
    const ueber = mitKonto(basis, -(dispoRahmen(basis) + 400_000));
    const r1 = krisenSchritt(ueber, m).neu;
    expect(r1.rueckstaende.length).toBeGreaterThan(0);
    const r2 = krisenSchritt({ ...ueber, krise: r1 }, (m + 1) as never).neu;
    const r3 = krisenSchritt({ ...ueber, krise: r2 }, (m + 2) as never).neu;
    expect([r1.stufe, r2.stufe, r3.stufe]).toEqual(['GELB', 'ORANGE', 'ROT']);
  });

  it('R-04 Regression „Kasse < 0 ohne Folgen“: jeder Monat über dem Dispo hat Rückstand und eine Nachricht der Krise', () => {
    let s = mitKonto(basis, -(dispoRahmen(basis) + 1_000_000));
    for (let i = 0; i < 6; i++) {
      s = monate(s, welt, 1);
      const ueber = Math.max(0, -s.konten.giroCent - dispoRahmen(s));
      if (ueber > 0) expect(s.krise?.rueckstaende.reduce((a, x) => a + x.betragCent, 0)).toBe(ueber);
    }
    expect(Object.values(s.posteingang).some((n) => n.code === 'KRISE_STUFE')).toBe(true);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Stufenwechsel nach oben höchstens eine Stufe je Monat (Mindestabstand)', () => {
    let s = mitKonto(basis, -(dispoRahmen(basis) + 2_000_000));
    let letzte = krisenZustand(s).stufe;
    for (let i = 0; i < 8; i++) {
      s = monate(s, welt, 1);
      const jetzt = krisenZustand(s).stufe;
      expect(krisenStufeIndex(jetzt) - krisenStufeIndex(letzte)).toBeLessThanOrEqual(1);
      letzte = jetzt;
    }
  });
});

describe('Optionen und Befehle', () => {
  function inKrise(): Spielstand {
    return monate(mitKonto(basis, -(dispoRahmen(basis) + 500_000)), welt, 1);
  }

  it('Optionen: Vorschau ist hash-neutral und nennt Wirkungsbeginn und Reichweite danach', () => {
    const s = inKrise();
    const vorher = JSON.stringify(s);
    const o = krisenOptionen(s, welt);
    expect(JSON.stringify(s)).toBe(vorher);
    const ids = o.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['STUNDUNG', 'VERKAUF', 'NEBENJOB', 'FAMILIENDARLEHEN']));
    for (const x of o) expect(x.wirkungAb).toBeGreaterThanOrEqual(s.uhr.monat);
    const stundung = o.find((x) => x.id === 'STUNDUNG');
    expect(stundung?.monatseffektCent).toBe(75_000);
    expect(stundung?.verschiebtNur).toBeDefined();
    const verkauf = o.find((x) => x.id === 'VERKAUF');
    expect(verkauf?.objektId).toBe('O1');
  });

  it('prioritaetSetzen: nur Umordnung der sechs Gläubiger', () => {
    const s = inKrise();
    const neu = tue(s, welt, {
      typ: 'prioritaetSetzen',
      reihenfolge: ['LEBEN', 'WEG', 'BANK', 'FINANZAMT', 'VERSORGER', 'DL'],
    });
    expect(neu.krise?.prioritaet[1]).toBe('WEG');
    expect(() => anwenden(s, befehl(s, { typ: 'prioritaetSetzen', reihenfolge: ['BANK'] }), welt)).toThrow();
  });

  it('Stundung: keine Rate, Zinsen kommen auf die Restschuld, danach wieder Rate', () => {
    let s = inKrise();
    const rest = s.darlehen.L1?.restschuldCent as number;
    s = tue(s, welt, { typ: 'stundungBeantragen', darlehenId: 'L1' });
    expect(s.krise?.optionen.STUNDUNG).toBe('GEWAEHLT');
    const bis = s.darlehen.L1?.stundungBis as number;
    expect(bis).toBe(s.uhr.monat + pw('crisis.stundung.monate') - 1);
    const nach1 = monate(s, welt, 1);
    expect(nach1.darlehen.L1?.restschuldCent).toBeGreaterThan(rest);
    expect(nach1.journal.some((b) => b.monat === nach1.uhr.monat && b.art === 'TILGUNG')).toBe(false);
    const spaeter = monate(nach1, welt, pw('crisis.stundung.monate') + 1);
    expect(spaeter.journal.some((b) => b.art === 'TILGUNG' && b.monat > bis)).toBe(true);
    expect(() => anwenden(s, befehl(s, { typ: 'stundungBeantragen', darlehenId: 'L1' }), welt)).toThrow();
  });

  it('Stundung gilt für alle laufenden Raten (wie die Vorschau) und einmal je Krise', () => {
    const s0 = inKrise();
    const l1 = s0.darlehen.L1 as NonNullable<Spielstand['darlehen'][string]>;
    const s: Spielstand = {
      ...s0,
      darlehen: { ...s0.darlehen, L2: { ...l1, id: 'L2', rateCent: cents(30_000) } },
    };
    const vorschau = krisenOptionen(s, welt).find((x) => x.id === 'STUNDUNG');
    expect(vorschau?.monatseffektCent).toBe(l1.rateCent + 30_000);
    const neu = tue(s, welt, { typ: 'stundungBeantragen', darlehenId: 'L1' });
    expect(neu.darlehen.L1?.stundungBis).toBeDefined();
    expect(neu.darlehen.L2?.stundungBis).toBe(neu.darlehen.L1?.stundungBis);
    // Nach Ablauf derselben Krise keine zweite Stundung (die Restschuld wüchse sonst ohne Grenze).
    const abgelaufen: Spielstand = {
      ...neu,
      darlehen: { ...neu.darlehen, L1: { ...l1, stundungBis: neu.uhr.monat - 1 } as typeof l1 },
    };
    expect(
      krisenFehler(abgelaufen, { typ: 'stundungBeantragen', darlehenId: 'L1' } as never, welt)?.code,
    ).toBe('OPTION_ENTSCHIEDEN');
  });

  it('Nebenjob: Zufluss je Monat über die Dauer, danach nicht mehr', () => {
    let s = inKrise();
    s = tue(s, welt, { typ: 'optionWaehlen', optionId: 'NEBENJOB', annehmen: true });
    expect(s.krise?.optionen.NEBENJOB).toBe('GEWAEHLT');
    const n = pw('crisis.nebenjob.monate');
    s = monate(s, welt, n + 2);
    expect(s.journal.filter((b) => b.art === 'NEBENJOB').length).toBe(n);
  });

  it('Familiendarlehen: Zufluss sofort, Rate je Monat, Konto bleibt gleich Journal', () => {
    let s = inKrise();
    const vor = s.konten.giroCent;
    s = tue(s, welt, { typ: 'optionWaehlen', optionId: 'FAMILIENDARLEHEN', annehmen: true });
    expect(s.konten.giroCent).toBe(vor + pw('crisis.familie.betragCent'));
    s = monate(s, welt, 3);
    expect(s.journal.filter((b) => b.art === 'FAMILIENDARLEHEN_RATE').length).toBe(3);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Familiendarlehen: die Raten ergeben auf den Cent den Betrag (letzte Rate mit Rest)', () => {
    let s = tue(inKrise(), welt, { typ: 'optionWaehlen', optionId: 'FAMILIENDARLEHEN', annehmen: true });
    s = monate(s, welt, pw('crisis.familie.monate') + 1);
    const raten = s.journal.filter((b) => b.art === 'FAMILIENDARLEHEN_RATE');
    expect(raten.length).toBe(pw('crisis.familie.monate'));
    expect(-raten.reduce((a, b) => a + b.betragCent, 0)).toBe(pw('crisis.familie.betragCent'));
  });

  it('Freihandverkauf legt einen Notverkauf an, Ablehnen und „Nichts tun“ entscheiden Optionen', () => {
    let s = inKrise();
    s = tue(s, welt, { typ: 'freihandverkauf', objektId: 'O1' });
    expect(Object.values(s.verkauf.vorgaenge).some((v) => v.notlage === 'NOTVERKAUF')).toBe(true);
    expect(s.krise?.optionen.VERKAUF).toBe('GEWAEHLT');
    expect(() => anwenden(s, befehl(s, { typ: 'freihandverkauf', objektId: 'O1' }), welt)).toThrow();
    s = tue(s, welt, { typ: 'optionWaehlen', optionId: 'NICHTS', annehmen: false });
    for (const id of OPTION_IDS)
      expect(['GEWAEHLT', 'ABGELEHNT', 'VERBRAUCHT']).toContain(s.krise?.optionen[id]);
    expect(alleOptionenEntschieden(krisenZustand(s))).toBe(true);
  });

  it('Stundung und Verkauf lassen sich nicht über optionWaehlen annehmen', () => {
    const s = inKrise();
    expect(() =>
      anwenden(s, befehl(s, { typ: 'optionWaehlen', optionId: 'STUNDUNG', annehmen: true }), welt),
    ).toThrow();
  });

  it('ohne Krise gibt es keine Option zu wählen', () => {
    const s = monate(mitKonto(basis, 20_000_000), welt, 1);
    expect(() =>
      anwenden(s, befehl(s, { typ: 'optionWaehlen', optionId: 'NEBENJOB', annehmen: true }), welt),
    ).toThrow();
  });
});

describe('Eskalation der Bank bis zum definierten Ende (AK-O08-2)', () => {
  /** Spiel ohne Einkommen, tief im Minus; `wahl` entscheidet je Monat, was der Spieler tut. */
  function lauf(strategie: (s: Spielstand, monat: number) => Spielstand, monateAnzahl = 40) {
    let s = mitKonto(
      { ...basis, spieler: { ...basis.spieler, nettoMonatCent: 200_000 } },
      -(dispoRahmen(basis) + 3_000_000),
    );
    const stufen: string[] = [];
    let ersteWarnung: number | null = null;
    for (let i = 0; i < monateAnzahl; i++) {
      s = strategie(s, i);
      const vor = s.krise?.stufe ?? 'GRUEN';
      s = monate(s, welt, 1);
      const k = krisenZustand(s);
      stufen.push(k.stufe);
      if (ersteWarnung === null && k.stufe !== 'GRUEN') ersteWarnung = s.uhr.monat;
      // Stufe 4 nur mit entschiedenen Optionen.
      if (k.stufe === 'SCHWARZ') expect(alleOptionenEntschieden(k)).toBe(true);
      expect(krisenStufeIndex(k.stufe) - krisenStufeIndex(vor)).toBeLessThanOrEqual(1);
      if (k.lauflende) {
        expect(k.lauflende.monat - (k.ersteWarnung ?? ersteWarnung ?? 0)).toBeGreaterThanOrEqual(
          pw('crisis.lauf.mindestMonate'),
        );
        break;
      }
    }
    return { s, stufen, k: krisenZustand(s) };
  }

  const nichts = (s: Spielstand) =>
    s.krise && !alleOptionenEntschieden(s.krise)
      ? tue(s, welt, { typ: 'optionWaehlen', optionId: 'NICHTS', annehmen: false })
      : s;

  it('Nichts tun: Kette Mahnung, Kündigung, Verwertung, Zwangsversteigerung, Lauf-Ende mit Privatinsolvenz', () => {
    const { s, k, stufen } = lauf(nichts, 60);
    expect(k.lauflende?.grund).toBe('PRIVATINSOLVENZ');
    expect(stufen).toContain('ROT');
    expect(stufen).toContain('SCHWARZ');
    expect(Object.values(s.posteingang).some((n) => n.code === 'KRISE_ENDE')).toBe(true);
    expect(k.zwangAusgeloest).toBe(true);
    expect(Object.values(s.verkauf.vorgaenge).some((v) => v.notlage === 'ZWANG')).toBe(true);
    expect(k.bankStatus).toBe('VERWERTUNG');
  });

  it('nach der Entspannung aus der Verwertung löst eine neue Verwertung wieder eine Zwangsversteigerung aus', () => {
    const gesund = mitKonto({ ...basis, darlehen: {} }, 20_000_000);
    const m = gesund.uhr.monat;
    const alt = {
      ...krisenZustand(gesund),
      bankStatus: 'VERWERTUNG' as const,
      bankSeit: m,
      zwangAusgeloest: true,
    };
    const { neu, ereignisse } = krisenSchritt({ ...gesund, krise: alt }, (m + 1) as never);
    expect(ereignisse.map((e) => e.code)).toContain('ENTSPANNUNG');
    expect(neu.bankStatus).toBe('NORMAL');
    expect(neu.zwangAusgeloest).toBeUndefined();
  });

  it('ohne Entscheidung über die Optionen wartet die Bank (Nachfrist), es gibt kein SCHWARZ', () => {
    const { stufen, k } = lauf((s) => s, 24);
    expect(stufen).not.toContain('SCHWARZ');
    expect(k.lauflende).toBeUndefined();
    expect(k.bankStatus).toBe('MAHNUNG');
  });

  it('Property mit Zufallsstrategien: Stufen steigen um höchstens eins, SCHWARZ erst nach Entscheidung, Ende nie früher als drei Monate', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 30, maxLength: 30 }), (wahl) => {
        const { s } = lauf((x, i) => {
          const w = wahl[i] ?? 0;
          if (!x.krise) return x;
          try {
            switch (w) {
              case 1:
                return tue(x, welt, { typ: 'optionWaehlen', optionId: 'NEBENJOB', annehmen: true });
              case 2:
                return tue(x, welt, { typ: 'stundungBeantragen', darlehenId: 'L1' });
              case 3:
                return tue(x, welt, { typ: 'optionWaehlen', optionId: 'FAMILIENDARLEHEN', annehmen: true });
              case 4:
                return tue(x, welt, { typ: 'freihandverkauf', objektId: 'O1' });
              case 5:
                return nichts(x);
              default:
                return x;
            }
          } catch {
            return x;
          }
        }, 30);
        expect(pruefeInvarianten(s)).toEqual([]);
      }),
      { numRuns: 15 },
    );
  });

  it('ohne Darlehen und ohne Objekt endet die Überziehung ebenfalls in einem definierten Zustand', () => {
    let s = mitKonto(
      {
        ...basis,
        objekte: {},
        einheiten: {},
        darlehen: {},
        mietvertraege: {},
        spieler: { ...basis.spieler, nettoMonatCent: 100_000 },
      },
      -(dispoRahmen(basis) + 2_000_000),
    );
    for (let i = 0; i < 40 && !s.krise?.lauflende; i++) {
      s = nichts(s);
      s = monate(s, welt, 1);
    }
    expect(s.krise?.lauflende?.grund).toBe('PRIVATINSOLVENZ');
  });
});
