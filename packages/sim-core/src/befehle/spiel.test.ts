import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { kontoErklaerung } from '../buch/konto.ts';
import { eur } from '../kern/geld.ts';
import { type MonthIndex, monatsSchluessel, monthIndex, plusMonate } from '../kern/kalender.ts';
import { ALLE_PARAMETER } from '../parameter/parameter.ts';
import { offeneEntscheidungen, type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { STARTPROFIL_IDS, type StartprofilId, startwerte } from '../spieler/startprofile.ts';
import { monatsSchritt, nettoImMonat, weiter } from '../zeit/monat.ts';
import { anwenden, BefehlFehler, befehl, lebenshaltungObergrenzeCent, validieren } from './befehle.ts';
import { neuesSpiel } from './neuesSpiel.ts';

const SEED = '0123456789abcdef0123456789abcdef';
const NOV_2026 = monthIndex(2026, 11);

function nMal(stand: Spielstand, n: number): Spielstand {
  let s = stand;
  for (let i = 0; i < n; i++) s = weiter(s, { typ: 'MONAT' }).stand;
  return s;
}

function journalSumme(s: Spielstand): number {
  return s.journal.reduce((a, b) => a + b.betragCent, 0);
}

describe('Startprofile', () => {
  const tabelle: [StartprofilId, string, number, number, number, number, number][] = [
    // id, Haushalt, Erwachsene, Netto €, EK €, Lebenshaltung €, Alter
    ['S1', 'SINGLE', 1, 3_100, 45_000, 2_350, 29],
    ['S2', 'PAAR', 2, 5_600, 80_000, 3_900, 34],
    ['S3', 'SINGLE', 1, 4_500, 20_000, 2_900, 31],
    ['S4', 'SINGLE', 1, 4_000, 120_000, 2_700, 41],
    ['S5', 'PAAR', 2, 4_800, 30_000, 3_300, 38],
    ['S6', 'SINGLE', 1, 3_100, 45_000, 2_350, 29],
  ];

  it.each(tabelle)('%s liefert die Startwerte laut 01 §5.2', (id, haushalt, erw, netto, ek, leb, alter) => {
    const s = neuesSpiel({ profilId: id, seed: SEED });
    expect(s.meta.profilId).toBe(id);
    expect(s.uhr.monat).toBe(NOV_2026);
    expect(s.meta.startMonat).toBe(NOV_2026);
    expect(s.spieler.haushalt).toBe(haushalt);
    expect(s.spieler.erwachsene).toBe(erw);
    expect(s.spieler.nettoMonatCent).toBe(eur(netto));
    expect(s.spieler.lebenshaltungMonatCent).toBe(eur(leb));
    expect(s.spieler.alter).toBe(alter);
    expect(s.konten.giroCent).toBe(eur(ek));
    expect(s.spieler.regionArs).toBe('04011');
    expect(s.spieler.regionId).toBe('R01');
    expect(s.journal).toEqual([
      { monat: NOV_2026, art: 'START', betragCent: eur(ek), saldoNachCent: eur(ek) },
    ]);
    expect(s.posteingang[`WILLKOMMEN-${NOV_2026}`]?.params).toEqual({ profilId: id });
  });

  it('S4 ist selbständig und schwankt um 30 %, S5 bekommt den Hinweis auf die geerbte ETW', () => {
    expect(startwerte('S4').beschaeftigung).toBe('SELBSTAENDIG');
    expect(startwerte('S4').nettoSchwankungBp).toBe(3000);
    expect(startwerte('S1').nettoSchwankungBp).toBe(0);
    expect(startwerte('S5').geerbteEtw).toBe(true);
    const s5 = neuesSpiel({ profilId: 'S5', seed: SEED });
    expect(s5.posteingang[`ERBE_ETW_FOLGT-${NOV_2026}`]?.status).toBe('INFO');
    expect(
      neuesSpiel({ profilId: 'S1', seed: SEED }).posteingang[`ERBE_ETW_FOLGT-${NOV_2026}`],
    ).toBeUndefined();
  });

  it('Lebenshaltung ist GESCHÄTZT mit Hinweis auf LR-51, Profilwerte sind DESIGN', () => {
    for (const p of ['S1', 'S2', 'S3', 'S4', 'S5'] as const) {
      expect(ALLE_PARAMETER[`spieler.${p}.lebenshaltung`].status).toBe('GESCHÄTZT');
      expect(ALLE_PARAMETER[`spieler.${p}.lebenshaltung`].hinweis).toContain('LR-51');
      expect(ALLE_PARAMETER[`spieler.${p}.netto`].status).toBe('DESIGN');
    }
  });

  it('S6 übernimmt eigene Angaben, andere Profile lehnen sie ab', () => {
    const angaben = {
      nettoMonatCent: eur(2_000),
      lebenshaltungMonatCent: eur(1_500),
      eigenkapitalCent: eur(10_000),
      regionId: 'R13',
      regionArs: '05315',
      regionName: 'Köln',
      haushalt: 'PAAR' as const,
    };
    const s = neuesSpiel({ profilId: 'S6', seed: SEED, eigeneAngaben: angaben });
    expect(s.spieler.nettoMonatCent).toBe(eur(2_000));
    expect(s.spieler.erwachsene).toBe(2);
    expect(s.spieler.regionName).toBe('Köln');
    expect(s.spieler.regionId).toBe('R13');
    expect(s.spieler.lebenshaltungGeschaetzt).toBe(false);
    expect(s.konten.giroCent).toBe(eur(10_000));
    expect(() => neuesSpiel({ profilId: 'S1', seed: SEED, eigeneAngaben: angaben })).toThrow(RangeError);
    expect(() =>
      neuesSpiel({ profilId: 'S6', seed: SEED, eigeneAngaben: { ...angaben, nettoMonatCent: 1.5 } }),
    ).toThrow(RangeError);
    expect(() => neuesSpiel({ profilId: 'S1', seed: 'kein-hex' })).toThrow(RangeError);
  });

  it('S6: Lebenshaltung über der Obergrenze (10× Netto) wird schon beim Start abgelehnt', () => {
    const angaben = {
      nettoMonatCent: eur(2_000),
      lebenshaltungMonatCent: eur(20_000),
      eigenkapitalCent: eur(10_000),
      regionId: 'R01',
      regionArs: '04011',
      regionName: 'Bremen',
      haushalt: 'SINGLE' as const,
    };
    const s = neuesSpiel({ profilId: 'S6', seed: SEED, eigeneAngaben: angaben });
    expect(s.spieler.lebenshaltungMonatCent).toBe(lebenshaltungObergrenzeCent(s));
    expect(() =>
      neuesSpiel({
        profilId: 'S6',
        seed: SEED,
        eigeneAngaben: { ...angaben, lebenshaltungMonatCent: eur(20_000) + 1 },
      }),
    ).toThrow(RangeError);
  });
});

describe('Monats-Pipeline', () => {
  it('Golden: S1, 12× Weiter → 54.000 € auf dem Girokonto', () => {
    const s = nMal(neuesSpiel({ profilId: 'S1', seed: SEED }), 12);
    expect(s.konten.giroCent).toBe(5_400_000);
    expect(s.konten.giroCent).toBe(eur(45_000) + 12 * (eur(3_100) - eur(2_350)));
    expect(s.journal).toHaveLength(25);
    expect(s.historie).toHaveLength(12);
    expect(s.uhr.monat).toBe(monthIndex(2027, 11));
    expect(monatsSchluessel(s.uhr.monat)).toBe('2027-11');
    expect(s.historie[0]).toEqual({
      monat: NOV_2026,
      einnahmenCent: eur(3_100),
      ausgabenCent: eur(2_350),
      saldoCent: eur(750),
      kontostandCent: eur(45_750),
    });
    expect(s.posteingang[`MONATSABSCHLUSS-${NOV_2026}`]?.params).toEqual({
      monat: NOV_2026,
      einnahmenCent: eur(3_100),
      ausgabenCent: eur(2_350),
      saldoCent: eur(750),
      kontostandCent: eur(45_750),
    });
  });

  it('verändert den Eingangsstand nicht', () => {
    const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });
    const h0 = spielstandHash(s0);
    nMal(s0, 3);
    expect(spielstandHash(s0)).toBe(h0);
  });

  it('Property: Saldo = EK + n × (Netto − Lebenshaltung), Journal deckt das Konto', () => {
    const profile = STARTPROFIL_IDS.filter((p) => p !== 'S4');
    fc.assert(
      fc.property(fc.constantFrom(...profile), fc.integer({ min: 0, max: 60 }), (id, n) => {
        const w = startwerte(id);
        const s = nMal(neuesSpiel({ profilId: id, seed: SEED }), n);
        expect(s.konten.giroCent).toBe(
          w.eigenkapitalCent + n * (w.nettoMonatCent - w.lebenshaltungMonatCent),
        );
        expect(journalSumme(s)).toBe(s.konten.giroCent);
        expect(s.journal.at(-1)?.saldoNachCent).toBe(s.konten.giroCent);
        expect(kontoErklaerung(s).wert).toBe(s.konten.giroCent);
      }),
      { numRuns: 40 },
    );
  });

  it('S4: Netto gleichverteilt zwischen 70 % und 130 % des Durchschnitts, Journal stimmt', () => {
    const s = nMal(neuesSpiel({ profilId: 'S4', seed: SEED }), 24);
    const gehalt = s.journal.filter((b) => b.art === 'GEHALT').map((b) => b.betragCent);
    expect(gehalt).toHaveLength(24);
    for (const g of gehalt) {
      expect(g).toBeGreaterThanOrEqual(eur(2_800));
      expect(g).toBeLessThanOrEqual(eur(5_200));
      expect(Number.isInteger(g)).toBe(true);
    }
    expect(new Set(gehalt).size).toBeGreaterThan(1);
    expect(journalSumme(s)).toBe(s.konten.giroCent);
    expect(kontoErklaerung(s).wert).toBe(s.konten.giroCent);
  });

  it('Determinismus: gleicher Seed → gleicher Hash, anderer Seed → anderer Hash (S4)', () => {
    const a = nMal(neuesSpiel({ profilId: 'S4', seed: SEED }), 24);
    const b = nMal(neuesSpiel({ profilId: 'S4', seed: SEED }), 24);
    const c = nMal(neuesSpiel({ profilId: 'S4', seed: 'fedcba9876543210fedcba9876543210' }), 24);
    expect(spielstandHash(a)).toBe(spielstandHash(b));
    expect(spielstandHash(a)).not.toBe(spielstandHash(c));
    expect(spielstandHash(a)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('Netto hängt nur von (Seed, Monat) ab, nicht von der Vorgeschichte (ADR 0004)', () => {
    const s = neuesSpiel({ profilId: 'S4', seed: SEED });
    const spaeter = nMal(s, 5);
    const t = plusMonate(NOV_2026, 7);
    expect(nettoImMonat(s, t)).toBe(nettoImMonat(spaeter, t));
  });

  it('BIS_DATUM ohne Stopp ist bitgleich zu n × MONAT (INV-22)', () => {
    const s0 = neuesSpiel({ profilId: 'S4', seed: SEED });
    const ziel = plusMonate(NOV_2026, 18) as MonthIndex;
    const r = weiter(s0, { typ: 'BIS_DATUM', ziel });
    expect(r.simulierteMonate).toBe(18);
    expect(r.stoppGrund).toBe('ZIEL');
    expect(spielstandHash(r.stand)).toBe(spielstandHash(nMal(s0, 18)));
    expect(weiter(r.stand, { typ: 'BIS_DATUM', ziel }).simulierteMonate).toBe(0);
  });

  it('BIS_EREIGNIS läuft höchstens 24 Monate', () => {
    const r = weiter(neuesSpiel({ profilId: 'S1', seed: SEED }), { typ: 'BIS_EREIGNIS' });
    expect(r.simulierteMonate).toBe(24);
    expect(r.stoppGrund).toBe('LIMIT');
  });

  it('Januar bringt die Nachricht NEUES_JAHR', () => {
    const s = nMal(neuesSpiel({ profilId: 'S1', seed: SEED }), 2);
    const jan = monthIndex(2027, 1);
    expect(s.posteingang[`NEUES_JAHR-${jan}`]?.params).toEqual({ jahr: 2027 });
    expect(
      nMal(neuesSpiel({ profilId: 'S1', seed: SEED }), 1).posteingang[`NEUES_JAHR-${jan}`],
    ).toBeUndefined();
  });

  it('offene Entscheidung mit Frist verfällt beim Monatswechsel', () => {
    const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });
    const mitFrist: Spielstand = {
      ...s0,
      posteingang: {
        ...s0.posteingang,
        x: {
          id: 'x',
          code: 'KONTO_NEGATIV',
          monat: NOV_2026,
          params: {},
          gelesen: false,
          stoppt: false,
          frist: plusMonate(NOV_2026, 1),
          optionen: ['verstanden'],
          status: 'OFFEN',
        },
      },
    };
    expect(monatsSchritt(mitFrist).posteingang.x?.status).toBe('VERFALLEN');
  });
});

describe('Konto negativ und Entscheidungen', () => {
  const knapp = () =>
    neuesSpiel({
      profilId: 'S6',
      seed: SEED,
      eigeneAngaben: {
        nettoMonatCent: eur(2_000),
        lebenshaltungMonatCent: eur(2_600),
        eigenkapitalCent: eur(1_000),
        regionId: 'R01',
        regionArs: '04011',
        regionName: 'Bremen',
        haushalt: 'SINGLE',
      },
    });

  it('erster negativer Saldo erzeugt KONTO_NEGATIV, Weiter stoppt vor dem nächsten Schritt', () => {
    const r1 = weiter(knapp(), { typ: 'BIS_EREIGNIS' });
    // 1.000 + 2 × (−600) < 0 nach dem zweiten Monat
    expect(r1.simulierteMonate).toBe(2);
    expect(r1.stoppGrund).toBe('ENTSCHEIDUNG');
    const offen = offeneEntscheidungen(r1.stand);
    // Z17: Zugleich meldet die Krise Stufe ORANGE (Konto im Minus) und hält an.
    expect(offen.map((n) => n.code).sort()).toEqual(['KONTO_NEGATIV', 'KRISE_STUFE']);
    expect(r1.stand.konten.giroCent).toBe(eur(-200));

    const blockiert = weiter(r1.stand, { typ: 'MONAT' });
    expect(blockiert.simulierteMonate).toBe(0);
    expect(blockiert.stoppGrund).toBe('ENTSCHEIDUNG');
    expect(blockiert.stand).toBe(r1.stand);

    // Alle offenen Hinweise mit „verstanden“ bestätigen; die Krise hält bei jeder höheren Stufe erneut an.
    let x = r1.stand;
    const quittiere = (st: typeof x): typeof x => {
      let y = st;
      for (const n of offeneEntscheidungen(y)) {
        y = anwenden(y, befehl(y, { typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: 'verstanden' }));
      }
      return y;
    };
    x = quittiere(x);
    expect(
      Object.values(x.posteingang).filter((n) => n.status === 'ENTSCHIEDEN').length,
    ).toBeGreaterThanOrEqual(2);
    let monate = 0;
    while (monate < 24) {
      const w = weiter(x, { typ: 'BIS_EREIGNIS' });
      monate += w.simulierteMonate;
      x = quittiere(w.stand);
      if (w.simulierteMonate === 0) break;
    }
    const weiterhin = { stand: x, simulierteMonate: monate };
    expect(weiterhin.simulierteMonate).toBeGreaterThanOrEqual(24);
    expect(Object.values(weiterhin.stand.posteingang).filter((n) => n.code === 'KONTO_NEGATIV')).toHaveLength(
      1,
    );
    expect(weiterhin.stand.konten.giroCent).toBe(eur(1_000) - (2 + weiterhin.simulierteMonate) * eur(600));
  });

  it('Befehle: validieren, anwenden, Log und Befehlsnummer', () => {
    const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });
    const wId = `WILLKOMMEN-${NOV_2026}`;
    const lesen = befehl(s0, { typ: 'nachrichtLesen', nachrichtId: wId });
    expect(lesen.id).toBe(`${NOV_2026}-0`);
    expect(validieren(s0, lesen)).toBeNull();
    const s1 = anwenden(s0, lesen);
    expect(s1.posteingang[wId]?.gelesen).toBe(true);
    expect(s0.posteingang[wId]?.gelesen).toBe(false);
    expect(s1.uhr.befehlNr).toBe(1);
    expect(s1.befehlslog).toEqual([lesen]);

    // gleicher Befehl noch einmal: ID passt nicht mehr
    expect(validieren(s1, lesen)?.code).toBe('ID_FALSCH');
    expect(validieren(s1, befehl(s1, { typ: 'nachrichtLesen', nachrichtId: 'gibt-es-nicht' }))?.code).toBe(
      'NACHRICHT_UNBEKANNT',
    );
    expect(
      validieren(s1, befehl(s1, { typ: 'ereignisEntscheiden', nachrichtId: wId, optionId: 'a' }))?.code,
    ).toBe('NICHT_OFFEN');
    expect(validieren(s1, befehl(s1, { typ: 'lebenshaltungAnpassen', neuCent: 0 }))?.code).toBe(
      'BETRAG_UNGUELTIG',
    );
    expect(validieren(s1, befehl(s1, { typ: 'lebenshaltungAnpassen', neuCent: 12.5 }))?.code).toBe(
      'BETRAG_UNGUELTIG',
    );
    expect(validieren(s1, befehl(s1, { typ: 'lebenshaltungAnpassen', neuCent: eur(31_000) }))).toBeNull();
    const zuHoch = validieren(s1, befehl(s1, { typ: 'lebenshaltungAnpassen', neuCent: eur(31_000) + 1 }));
    expect(zuHoch).toEqual({
      code: 'BETRAG_ZU_HOCH',
      params: { neuCent: eur(31_000) + 1, maxCent: eur(31_000) },
    });
    expect(() => anwenden(s1, lesen)).toThrow(BefehlFehler);

    const s2 = anwenden(s1, befehl(s1, { typ: 'lebenshaltungAnpassen', neuCent: eur(2_000) }));
    expect(s2.spieler.lebenshaltungMonatCent).toBe(eur(2_000));
    const s3 = weiter(s2, { typ: 'MONAT' }).stand;
    expect(s3.konten.giroCent).toBe(eur(45_000) + eur(1_100));
    expect(
      validieren(s3, { ...befehl(s3, { typ: 'nachrichtLesen', nachrichtId: wId }), monat: NOV_2026 })?.code,
    ).toBe('MONAT_FALSCH');
  });

  it('Kontoerklärung: Startkapital + Gehalt − Lebenshaltung, mit Schätz-Markierung', () => {
    const s = nMal(neuesSpiel({ profilId: 'S1', seed: SEED }), 12);
    const k = kontoErklaerung(s);
    expect(k.wert).toBe(5_400_000);
    expect(k.enthaeltSchaetzung).toBe(true);
    expect(k.herleitung.map((p) => [p.schluessel, p.op, p.wert])).toEqual([
      ['eingabe.startkapital', '+', eur(45_000)],
      ['eingabe.gehaltSumme', '+', 12 * eur(3_100)],
      ['eingabe.lebenshaltungSumme', '−', 12 * eur(2_350)],
    ]);
    const nachSechs = kontoErklaerung(s, plusMonate(NOV_2026, 5));
    expect(nachSechs.wert).toBe(s.historie[5]?.kontostandCent);
  });

  it('Kontoerklärung bleibt geschätzt, solange ein Monat mit geschätzter Lebenshaltung im Zeitraum liegt', () => {
    const s0 = nMal(neuesSpiel({ profilId: 'S1', seed: SEED }), 3);
    const s1 = anwenden(s0, befehl(s0, { typ: 'lebenshaltungAnpassen', neuCent: eur(2_000) }));
    const s = nMal(s1, 2);
    const k = kontoErklaerung(s);
    expect(k.enthaeltSchaetzung).toBe(true);
    expect(k.parameter).toEqual(['spieler.S1.lebenshaltung']);
    expect(ALLE_PARAMETER['spieler.S1.lebenshaltung'].hinweis).toContain('LR-51');
    // Nur Monate mit eigener Lebenshaltung: nicht geschätzt.
    const lh = s.journal.filter((b) => b.art === 'LEBENSHALTUNG');
    expect(lh.map((b) => b.geschaetzt === true)).toEqual([true, true, true, false, false]);
    // S6 mit eigenen Angaben: nie geschätzt.
    expect(
      kontoErklaerung(
        nMal(
          neuesSpiel({
            profilId: 'S6',
            seed: SEED,
            eigeneAngaben: {
              nettoMonatCent: eur(2_000),
              lebenshaltungMonatCent: eur(1_000),
              eigenkapitalCent: eur(1_000),
              regionId: 'R01',
              regionArs: '04011',
              regionName: 'Bremen',
              haushalt: 'SINGLE',
            },
          }),
          2,
        ),
      ).enthaeltSchaetzung,
    ).toBe(false);
  });
});

describe('Befehl hilfestufeSetzen', () => {
  const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });
  it('setzt die Hilfestufe im Spielstand, ungültige Stufen werden abgelehnt', () => {
    expect(s0.einstellungen.hilfestufe).toBe(2);
    for (const stufe of [1, 3] as const) {
      const s1 = anwenden(s0, befehl(s0, { typ: 'hilfestufeSetzen', stufe }));
      expect(s1.einstellungen.hilfestufe).toBe(stufe);
      expect(s1.befehlslog).toHaveLength(1);
    }
    for (const stufe of [0, 4, 1.5]) {
      const b = befehl(s0, { typ: 'hilfestufeSetzen', stufe: stufe as 1 });
      expect(validieren(s0, b)?.code).toBe('HILFESTUFE_UNGUELTIG');
      expect(() => anwenden(s0, b)).toThrow(BefehlFehler);
    }
  });
});
