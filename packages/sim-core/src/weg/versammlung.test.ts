import { describe, expect, it } from 'vitest';
import { befehl, validieren } from '../befehle/befehle.ts';
import { bp, cents } from '../kern/geld.ts';
import { jahrVon } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { wegIdFuer } from './hausgeld.ts';
import type { Beschluss, Weg } from './typen.ts';
import {
  beschlussId,
  sonderumlageVorschau,
  spielerAnteilCent,
  stimmenAuszaehlen,
  versammlungsMonat,
} from './versammlung.ts';

const WELT = weltMit(MPB_GILT);
const rng = (...k: (string | number)[]) => strom(SEED, k[0] as 'WEG', ...k.slice(1));

/** Spielt Seeds durch, bis eine Einladung zur Sonderumlage offen im Posteingang liegt. */
function mitEinladung(ab = 0): { s: Spielstand; seed: string; weg: Weg; beschluss: Beschluss } {
  for (let i = ab; i < ab + 24; i++) {
    const seed = `${SEED.slice(0, -2)}${i.toString(16).padStart(2, '0')}`;
    let s: Spielstand;
    try {
      s = startMitObjekt(WELT, seed);
    } catch {
      continue; // Der Kauf ist bei diesem Seed gescheitert.
    }
    for (let m = 0; m < 40; m++) {
      s = monate(s, WELT, 1);
      const n = Object.values(s.posteingang).find((x) => x.code === 'WEG_EINLADUNG' && x.status === 'OFFEN');
      if (n) {
        const weg = s.weg[n.params.wegId as string] as Weg;
        return {
          s,
          seed,
          weg,
          beschluss: weg.beschluesse.find((b) => b.id === n.params.beschlussId) as Beschluss,
        };
      }
    }
  }
  throw new Error('keine Einladung gefunden');
}

const beispielWeg = (profil: 'SPARSAM' | 'NEUTRAL' | 'SANIERUNGSFREUDIG', ruecklage = 1): Weg => ({
  id: 'WEG-T',
  objektId: 'O1',
  einheiten: [
    { eigentuemer: 'SPIELER', meaBp: bp(1_000) },
    ...Array.from({ length: 9 }, (_, i) => ({ eigentuemer: `N${i + 1}`, meaBp: bp(1_000) })),
  ],
  ruecklageCent: cents(ruecklage),
  ruecklageSollCent: cents(1_000_000),
  wirtschaftsplan: [],
  beschluesse: [],
  npcProfile: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`N${i + 1}`, profil])),
  versammlungQuartal: 1,
  abrechnungen: {},
});
const beschlussT: Beschluss = {
  id: 'B-2027',
  art: 'SONDERUMLAGE',
  betragGesamtCent: cents(1_200_000),
  versammlung: 330 as Beschluss['versammlung'],
  faelligMonat: 332 as Beschluss['versammlung'],
};

describe('Abstimmung (rein)', () => {
  it('ist deterministisch je (WEG, Monat, Beschluss)', () => {
    const w = beispielWeg('NEUTRAL');
    expect(stimmenAuszaehlen(w, beschlussT, rng, 330 as Beschluss['versammlung'])).toEqual(
      stimmenAuszaehlen(w, beschlussT, rng, 330 as Beschluss['versammlung']),
    );
  });

  it('die Spielerstimme wirkt nur mit dem eigenen Gewicht', () => {
    const w = beispielWeg('NEUTRAL');
    const m = 330 as Beschluss['versammlung'];
    const ja = stimmenAuszaehlen(w, { ...beschlussT, spielerStimme: 'ZUSTIMMEN' }, rng, m);
    const nein = stimmenAuszaehlen(w, { ...beschlussT, spielerStimme: 'ABLEHNEN' }, rng, m);
    const keine = stimmenAuszaehlen(w, beschlussT, rng, m);
    const enthalten = stimmenAuszaehlen(w, { ...beschlussT, spielerStimme: 'ENTHALTEN' }, rng, m);
    expect(keine).toEqual(enthalten);
    expect(ja.zustimmungBp).toBeGreaterThanOrEqual(keine.zustimmungBp);
    expect(nein.zustimmungBp).toBeLessThanOrEqual(keine.zustimmungBp);
    // Ein Zehntel der Stimmen kippt höchstens einen Rest, nie das ganze Ergebnis: Abstand höchstens ein Zehntel von 100 %.
    expect(ja.zustimmungBp - nein.zustimmungBp).toBeLessThanOrEqual(1_200);
  });

  it('Profil und Finanzlage bestimmen das Stimmverhalten der Miteigentümer', () => {
    const anteil = (profil: 'SPARSAM' | 'NEUTRAL' | 'SANIERUNGSFREUDIG', ruecklage: number) => {
      let summe = 0;
      for (let m = 300; m < 340; m++) {
        summe += stimmenAuszaehlen(
          beispielWeg(profil, ruecklage),
          beschlussT,
          rng,
          m as Beschluss['versammlung'],
        ).zustimmungBp;
      }
      return summe / 40;
    };
    const voll = 1_000_000;
    expect(anteil('SANIERUNGSFREUDIG', voll)).toBeGreaterThan(anteil('NEUTRAL', voll));
    expect(anteil('NEUTRAL', voll)).toBeGreaterThan(anteil('SPARSAM', voll));
    // Eine dünne Rücklage macht eine Sonderumlage zustimmungsfähiger.
    expect(anteil('NEUTRAL', 1)).toBeGreaterThan(anteil('NEUTRAL', voll));
  });

  it('Ohne abgegebene Stimme ist der Beschluss abgelehnt', () => {
    const w = { ...beispielWeg('NEUTRAL'), einheiten: [{ eigentuemer: 'SPIELER', meaBp: bp(10_000) }] };
    expect(stimmenAuszaehlen(w, beschlussT, rng, 330 as Beschluss['versammlung']).ergebnis).toBe('ABGELEHNT');
    expect(
      stimmenAuszaehlen(
        w,
        { ...beschlussT, spielerStimme: 'ZUSTIMMEN' },
        rng,
        330 as Beschluss['versammlung'],
      ).ergebnis,
    ).toBe('ANGENOMMEN');
  });

  it('der Anteil des Spielers folgt dem Miteigentumsanteil', () => {
    expect(spielerAnteilCent(beispielWeg('NEUTRAL'), 1_200_000)).toBe(120_000);
  });
});

describe('Versammlung im Spiel (E-22)', () => {
  const fall = mitEinladung();

  it('Einladung stoppt, nennt die Folgen und verrät das Ergebnis nicht (INV-09)', () => {
    const { s, weg, beschluss } = fall;
    const n = Object.values(s.posteingang).find((x) => x.code === 'WEG_EINLADUNG') as NonNullable<
      (typeof s.posteingang)[string]
    >;
    expect(n.stoppt).toBe(true);
    expect(n.optionen).toEqual(['zustimmen', 'ablehnen', 'enthalten']);
    expect(n.frist).toBe(beschluss.versammlung + 1);
    expect(n.params.anteilCent).toBe(spielerAnteilCent(weg, beschluss.betragGesamtCent));
    expect(n.params.ruecklageNachCent).toBe(weg.ruecklageCent + beschluss.betragGesamtCent);
    expect(Object.keys(n.params).some((k) => /ergebnis|zustimmung(?!Bp$)/i.test(k))).toBe(false);
    expect(beschluss.ergebnis).toBeUndefined();
    expect(beschluss.zustimmungBp).toBeUndefined();
    expect(beschluss.versammlung).toBe(versammlungsMonat(weg, Number(String(beschluss.id).slice(2))));
    expect(beschluss.id).toBe(beschlussId(Number(beschluss.id.slice(2))));
  });

  it('zwei Gemeinschaften im selben Monat: Einladung und Ergebnis kommen für beide an', () => {
    // Zweite Wohnung als Kopie der ersten, einen Monat vor der Einladung: beide Gemeinschaften laden gleichzeitig ein.
    let vor = startMitObjekt(WELT, fall.seed);
    const einladung = Object.values(fall.s.posteingang).find((n) => n.code === 'WEG_EINLADUNG');
    const start = (einladung?.monat ?? 0) - vor.uhr.monat;
    vor = monate(vor, WELT, Math.max(0, start - 1));
    const weg2 = wegIdFuer('O2');
    let x: Spielstand = {
      ...vor,
      objekte: { ...vor.objekte, O2: { ...(vor.objekte.O1 as Spielstand['objekte'][string]), id: 'O2' } },
      gebaeude: {
        ...vor.gebaeude,
        O2: { ...(vor.gebaeude.O1 as Spielstand['gebaeude'][string]), objektId: 'O2' },
      },
      weg: { ...vor.weg, [weg2]: { ...(vor.weg[wegIdFuer('O1')] as Weg), id: weg2, objektId: 'O2' } },
    };
    const wegIds = (code: string) =>
      Object.values(x.posteingang)
        .filter((n) => n.code === code)
        .map((n) => n.params.wegId)
        .sort();
    const beide = [wegIdFuer('O1'), weg2].sort();
    for (let i = 0; i < 4 && wegIds('WEG_EINLADUNG').length === 0; i++) x = monate(x, WELT, 1);
    expect(wegIds('WEG_EINLADUNG')).toEqual(beide);
    x = monate(x, WELT, fall.beschluss.versammlung - x.uhr.monat + 1);
    expect(wegIds('WEG_BESCHLUSS')).toEqual(beide);
  });

  it('die Vorschau ändert nichts (INV-08)', () => {
    const { s, weg, beschluss } = fall;
    const vorher = JSON.stringify(s);
    const v = sonderumlageVorschau(weg, beschluss);
    expect(v.faelligMonat).toBe(beschluss.faelligMonat);
    expect(v.anteilCent).toBeGreaterThan(0);
    const b = befehl(s, {
      typ: 'wegAbstimmen',
      wegId: weg.id,
      beschlussId: beschluss.id,
      stimme: 'ZUSTIMMEN',
    });
    expect(validieren(s, b, WELT)).toBeNull();
    expect(JSON.stringify(s)).toBe(vorher);
  });

  it('Abstimmen markiert die Einladung als entschieden und lässt sich bis zur Versammlung ändern', () => {
    const { s, weg, beschluss } = fall;
    let x = tue(s, WELT, {
      typ: 'wegAbstimmen',
      wegId: weg.id,
      beschlussId: beschluss.id,
      stimme: 'ABLEHNEN',
    });
    const n = Object.values(x.posteingang).find((m) => m.code === 'WEG_EINLADUNG');
    expect(n).toMatchObject({ status: 'ENTSCHIEDEN', gewaehlt: 'ablehnen', stoppt: false });
    x = tue(x, WELT, { typ: 'wegAbstimmen', wegId: weg.id, beschlussId: beschluss.id, stimme: 'ZUSTIMMEN' });
    expect((x.weg[weg.id] as Weg).beschluesse.find((b) => b.id === beschluss.id)?.spielerStimme).toBe(
      'ZUSTIMMEN',
    );
  });

  it('Fehler: unbekannte WEG, unbekannter Beschluss, ungültige Stimme', () => {
    const { s, weg, beschluss } = fall;
    const f = (d: Partial<{ wegId: string; beschlussId: string; stimme: string }>) =>
      validieren(
        s,
        befehl(s, {
          typ: 'wegAbstimmen',
          wegId: weg.id,
          beschlussId: beschluss.id,
          stimme: 'ZUSTIMMEN',
          ...d,
        } as never),
        WELT,
      )?.code;
    expect(f({ wegId: 'WEG-X' })).toBe('WEG_UNBEKANNT');
    expect(f({ beschlussId: 'B-0' })).toBe('BESCHLUSS_UNBEKANNT');
    expect(f({ stimme: 'VIELLEICHT' })).toBe('STIMME_UNGUELTIG');
  });

  it('Versammlung: Ergebnis entsteht dort, Meldung, Fälligkeit und Buchung als nicht umlagefähige Sonderumlage', () => {
    const { s: roh, weg: wegRoh, beschluss } = fall;
    // Sanierungsfreudige Miteigentümer und eine leere Rücklage: der Antrag geht durch.
    const weg: Weg = {
      ...wegRoh,
      ruecklageCent: cents(0),
      npcProfile: Object.fromEntries(
        Object.keys(wegRoh.npcProfile).map((k) => [k, 'SANIERUNGSFREUDIG' as const]),
      ),
    };
    const s: Spielstand = { ...roh, weg: { ...roh.weg, [weg.id]: weg } };
    let x = tue(s, WELT, {
      typ: 'wegAbstimmen',
      wegId: weg.id,
      beschlussId: beschluss.id,
      stimme: 'ZUSTIMMEN',
    });
    while (x.uhr.monat <= beschluss.versammlung) {
      const b = (x.weg[weg.id] as Weg).beschluesse.find((y) => y.id === beschluss.id) as Beschluss;
      expect(b.ergebnis).toBeUndefined();
      x = monate(x, WELT, 1);
    }
    const b = (x.weg[weg.id] as Weg).beschluesse.find((y) => y.id === beschluss.id) as Beschluss;
    expect(b.ergebnis).toBe('ANGENOMMEN');
    expect(b.spielerStimme).toBe('ZUSTIMMEN');
    const meldung = Object.values(x.posteingang).find((n) => n.code === 'WEG_BESCHLUSS');
    expect(meldung?.params.ergebnis).toBe('ANGENOMMEN');
    const anteil = spielerAnteilCent(weg, beschluss.betragGesamtCent);
    const ruecklage0 = (x.weg[weg.id] as Weg).ruecklageCent;
    expect(x.journal.some((j) => j.art === 'SONDERUMLAGE')).toBe(false);
    while (x.uhr.monat <= beschluss.faelligMonat) x = monate(x, WELT, 1);
    const buchungen = x.journal.filter((j) => j.art === 'SONDERUMLAGE');
    expect(buchungen).toHaveLength(1);
    expect(buchungen[0]?.betragCent).toBe(-anteil);
    expect(buchungen[0]?.monat).toBe(beschluss.faelligMonat);
    const nach = x.weg[weg.id] as Weg;
    expect(nach.beschluesse.find((y) => y.id === beschluss.id)?.gebucht).toBe(true);
    // Mit Bauteilplan (Z11) bezahlt die Rücklage danach das Bauteil, die Gemeinschaft erneuert es.
    const frei = ruecklage0 + beschluss.betragGesamtCent - (beschluss.massnahmeKostenGesamtCent ?? 0);
    expect(nach.ruecklageCent).toBeGreaterThanOrEqual(Math.max(0, frei));
    if (beschluss.bauteil) {
      const b = x.gebaeude[weg.objektId]?.bauteile.find((y) => y.typ === beschluss.bauteil);
      expect(b?.einbauJahr).toBe(jahrVon(beschluss.faelligMonat));
    }
    expect(Object.values(x.posteingang).some((n) => n.code === 'SONDERUMLAGE_FAELLIG')).toBe(true);
    // Gebucht wird genau einmal.
    x = monate(x, WELT, 3);
    expect(x.journal.filter((j) => j.art === 'SONDERUMLAGE')).toHaveLength(1);
    expect(pruefeInvarianten(x)).toEqual([]);
  });

  it('abgelehnter Antrag: keine Buchung', () => {
    const { s: roh, weg: wegRoh, beschluss } = fall;
    const weg: Weg = {
      ...wegRoh,
      ruecklageCent: wegRoh.ruecklageSollCent,
      npcProfile: Object.fromEntries(Object.keys(wegRoh.npcProfile).map((k) => [k, 'SPARSAM' as const])),
    };
    let x: Spielstand = { ...roh, weg: { ...roh.weg, [weg.id]: weg } };
    x = tue(x, WELT, { typ: 'wegAbstimmen', wegId: weg.id, beschlussId: beschluss.id, stimme: 'ABLEHNEN' });
    while (x.uhr.monat <= beschluss.faelligMonat) x = monate(x, WELT, 1);
    expect((x.weg[weg.id] as Weg).beschluesse.find((y) => y.id === beschluss.id)?.ergebnis).toBe('ABGELEHNT');
    expect(x.journal.some((j) => j.art === 'SONDERUMLAGE')).toBe(false);
  });

  it('Standardfolge: ohne Stimme verfällt die Einladung, der Beschluss läuft ohne Spielerstimme', () => {
    const { s, weg, beschluss } = fall;
    let x = s;
    while (x.uhr.monat <= beschluss.versammlung) x = monate(x, WELT, 1);
    const b = (x.weg[weg.id] as Weg).beschluesse.find((y) => y.id === beschluss.id) as Beschluss;
    expect(b.spielerStimme).toBeUndefined();
    expect(b.ergebnis).toBeDefined();
    const n = Object.values(x.posteingang).find((m) => m.code === 'WEG_EINLADUNG');
    expect(n).toMatchObject({ status: 'VERFALLEN', stoppt: false });
    expect(Object.values(x.posteingang).find((m) => m.code === 'WEG_BESCHLUSS')?.params.spielerStimme).toBe(
      'KEINE',
    );
    // Nach der Versammlung ist die Abstimmung geschlossen.
    expect(
      validieren(
        x,
        befehl(x, { typ: 'wegAbstimmen', wegId: weg.id, beschlussId: beschluss.id, stimme: 'ZUSTIMMEN' }),
        WELT,
      )?.code,
    ).toBe('ABSTIMMUNG_GESCHLOSSEN');
  });

  it('läuft deterministisch: gleicher Seed, gleicher Beschluss', () => {
    const a = mitEinladung();
    expect(a.seed).toBe(fall.seed);
    expect(a.beschluss).toEqual(fall.beschluss);
    expect(wegIdFuer('O1')).toBe(a.weg.id);
  });
});
