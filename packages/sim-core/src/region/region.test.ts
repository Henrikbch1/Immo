import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bp } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import type { MakroZustand } from '../makro/typen.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type Lageklasse, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import {
  kaufpreisfaktor,
  lageklasseAusStruktur,
  naechstePhase,
  regionenStart,
  regionSchritt,
  regionStart,
} from './logik.ts';
import { REGION_PARAMETER, regionParameter } from './parameter.ts';
import { alleRegionSichten, erklaereKaufpreisfaktor, regionSicht } from './select.ts';
import type { MarktPhase, RegionZustand } from './typen.ts';

const SEED = '00112233445566778899aabbccddeeff';
const P = regionParameter();

/**
 * Bremer Startwerte der Welt (Z6 T1): R01 aus `@immo/data` Marktwert (Stadt Bremen, ETW 2.520 €/m², Miete 11,50 €/m²,
 * beide GESCHÄTZT, Quelle Q); R02 Bremerhaven ohne Marktwert, Bund × Lagefaktor B (WELT_PARAMETER, Stand Z6).
 */
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const BREMERHAVEN: RegionStatisch = {
  id: 'R02',
  ars: '04012',
  name: 'Bremerhaven',
  land: 'HB',
  lageklasse: 'B',
  etwPreisCentJeM2: {
    wert: Math.round((pw('welt.bund.etwPreisJeM2') * pw('welt.lagefaktor.preis.B')) / 10_000),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: 'welt.bund.etwPreisJeM2 × welt.lagefaktor.preis.B',
  },
  mieteCentJeM2: {
    wert: Math.round((pw('welt.bund.mieteJeM2') * pw('welt.lagefaktor.miete.B')) / 10_000),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: 'welt.bund.mieteJeM2 × welt.lagefaktor.miete.B',
  },
};
const WELT = baueWelt([BREMERHAVEN, BREMEN]);

/** Echter Makro-Start (Indizes Basis 10 000, Z6); der Test-Makro skaliert den nationalen Preisindex als Faktor dazu. */
const MAKRO_START = makroStart(makroParameter());

function makro(faktor: number, vpi = 200): MakroZustand {
  return {
    ...MAKRO_START,
    vpiJahresrateBp: bp(vpi),
    preisIdxNat: Math.max(1, Math.round(MAKRO_START.preisIdxNat * faktor)),
  };
}

function mitMakro(s: Spielstand, m: MakroZustand | null = makro(1)): Spielstand {
  return { ...s, makro: m };
}

/** Region mit gegebener Lageklasse aus den Bremer Werten. */
function alsKlasse(klasse: Lageklasse): RegionStatisch {
  return { ...BREMERHAVEN, id: `K${klasse}`, lageklasse: klasse };
}

/** Läuft n Monate mit konstanter monatlicher nationaler Preisrate (Faktor je Monat). */
function lauf(statisch: RegionStatisch, n: number, nat: number, seed = SEED): RegionZustand[] {
  let z = regionStart(statisch, P);
  let natIdx = 1;
  const pfad: RegionZustand[] = [];
  for (let t = 1; t <= n; t++) {
    natIdx *= nat;
    z = regionSchritt(z, statisch, makro(natIdx), P, strom(seed, 'REGION', t, statisch.ars));
    pfad.push(z);
  }
  return pfad;
}

describe('Lageklassenregel (02 §2.2, region.lageklasse.regel)', () => {
  it.each([
    [500_000, 1, 'A'],
    [1_800_000, 1, 'A'],
    [499_999, 1, 'B'],
    [100_000, 1, 'B'],
    [300_000, 2, 'C'],
    [99_999, 1, 'C'],
    [20_000, 3, 'C'],
    [19_999, 1, 'D'],
    [3_000, 3, 'D'],
  ] as const)('%i Einwohner, DEGURBA %i → %s', (ew, degurba, erwartet) => {
    expect(lageklasseAusStruktur(ew, degurba, P)).toBe(erwartet);
  });
});

describe('Startwerte', () => {
  it('Bremen und Bremerhaven entsprechen der Welt (Index 1)', () => {
    const s = mitMakro(neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT }));
    expect(Object.keys(s.regionen)).toEqual(['R01', 'R02']);
    const hb = regionSicht(s, WELT, 'R01');
    expect(hb?.preis).toEqual({ centJeM2: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' });
    expect(hb?.miete.centJeM2).toBe(1_150);
    expect(hb?.lageklasse).toBe('A');
    const bhv = regionSicht(s, WELT, 'R02');
    expect(bhv?.preis.centJeM2).toBe(BREMERHAVEN.etwPreisCentJeM2.wert);
    expect(bhv?.miete.centJeM2).toBe(BREMERHAVEN.mieteCentJeM2.wert);
    expect(bhv?.preis.stufe).toBe('BUND');
    // Bremen: F = 2520 / (12 × 11,50) = 18,26
    expect(hb?.kaufpreisfaktorX100).toBe(1_826);
    expect(bhv?.kaufpreisfaktorX100).toBeGreaterThan(0);
  });

  it('ohne Welt keine Regionen; unbekannte Region ergibt null', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    expect(s.regionen).toEqual({});
    expect(regionSicht(s, WELT, 'R01')).toBeNull();
    expect(
      alleRegionSichten(mitMakro(neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT })), WELT),
    ).toHaveLength(2);
    expect(regionSicht(neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT }), WELT, 'R99')).toBeNull();
  });

  it('Startleerstand je Lageklasse aus den Parametern', () => {
    const start = regionenStart(baueWelt(['A', 'B', 'C', 'D'].map((k) => alsKlasse(k as Lageklasse))), P);
    expect(Object.values(start).map((z) => z.leerstandBp)).toEqual([200, 300, 500, 800]);
  });
});

describe('Regionalmarkt: Wertebereiche (02 §2.2 Tests)', () => {
  const nat = fc.constantFrom(0.97, 0.995, 1, 1.004, 1.02);
  const klasse = fc.constantFrom<Lageklasse>('A', 'B', 'C', 'D');

  it('Faktor F in [5, 60] und Leerstand in [0, 25 %] über 40 Jahre, jede Klasse und Rate', () => {
    fc.assert(
      fc.property(klasse, nat, fc.stringMatching(/^[0-9a-f]{8}$/), (k, rate, seed) => {
        for (const z of lauf(alsKlasse(k), 480, rate, seed)) {
          const f = kaufpreisfaktor(alsKlasse(k), z);
          expect(f).toBeGreaterThanOrEqual(500);
          expect(f).toBeLessThanOrEqual(6_000);
          expect(z.leerstandBp).toBeGreaterThanOrEqual(0);
          expect(z.leerstandBp).toBeLessThanOrEqual(2_500);
          expect(Number.isInteger(z.leerstandBp) && Number.isInteger(z.angebotsdruckBp)).toBe(true);
          expect(z.preisIdx).toBeGreaterThan(0);
          expect(z.mietIdx).toBeGreaterThan(0);
          expect(Number.isInteger(z.preisIdx) && Number.isInteger(z.mietIdx)).toBe(true);
        }
      }),
      { numRuns: 30 },
    );
  });

  it('extremer Absturz hält den Preis am Faktorband (Untergrenze greift)', () => {
    const pfad = lauf(BREMEN, 100, 0.95); // nationaler Index bleibt > 0 (Basis 10 000)
    expect(kaufpreisfaktor(BREMEN, pfad.at(-1) as RegionZustand)).toBe(500);
  });

  it('Phasen sind immer gültig', () => {
    const erlaubt: MarktPhase[] = ['ERHOLUNG', 'BOOM', 'UEBERHITZUNG', 'KORREKTUR', 'TAL'];
    for (const z of lauf(BREMEN, 240, 1.01)) expect(erlaubt).toContain(z.phase);
  });
});

describe('Regionalmarkt: Dynamik', () => {
  it('ist deterministisch je (REGION, monat, ars) und unabhängig von anderen Regionen', () => {
    expect(lauf(BREMEN, 36, 1.003)).toEqual(lauf(BREMEN, 36, 1.003));
    const a = regionSchritt(
      regionStart(BREMEN, P),
      BREMEN,
      makro(1.003),
      P,
      strom(SEED, 'REGION', 1, '04011'),
    );
    const andere = regionSchritt(
      regionStart(BREMEN, P),
      BREMEN,
      makro(1.003),
      P,
      strom(SEED, 'REGION', 1, '04012'),
    );
    expect(andere.preisIdx).not.toBe(a.preisIdx);
    expect(
      regionSchritt(regionStart(BREMEN, P), BREMEN, makro(1.003), P, strom(SEED, 'REGION', 2, '04011'))
        .preisIdx,
    ).not.toBe(a.preisIdx);
  });

  it('Zyklus-Beta: A folgt dem nationalen Anstieg stärker als D (Mittel über Seeds)', () => {
    const mittel = (k: Lageklasse) => {
      let summe = 0;
      for (let i = 0; i < 20; i++) summe += lauf(alsKlasse(k), 60, 1.005, `seed${i}`).at(-1)?.preisIdx ?? 0;
      return summe / 20;
    };
    expect(mittel('A')).toBeGreaterThan(mittel('D'));
  });

  it('ohne nationale Bewegung und ohne Schock kehrt der Leerstand zu v* zurück', () => {
    const s0: RegionStatisch = alsKlasse('C');
    let z: RegionZustand = { ...regionStart(s0, P), leerstandBp: bp(1_500) };
    const ohneSchock = { ...P, sigmaEtaBp: { A: 0, B: 0, C: 0, D: 0 } };
    for (let t = 1; t <= 120; t++)
      z = regionSchritt(z, s0, makro(1), ohneSchock, strom(SEED, 'REGION', t, s0.ars));
    expect(Math.abs(z.leerstandBp - P.vstarBp.C)).toBeLessThan(20);
  });

  it('Mietindex steigt bei Inflation, wenn der Leerstand im Gleichgewicht ist', () => {
    const z = regionSchritt(
      regionStart(BREMEN, P),
      BREMEN,
      makro(1, 240),
      P,
      strom(SEED, 'REGION', 1, '04011'),
    );
    expect(z.mietIdx).toBe(10_000 + 20); // 10 000 × (1 + 240 bp / 12 / 10 000)
  });

  it('Knappheit (Leerstand unter v*) hebt Miete stärker als Gleichgewicht', () => {
    const knapp: RegionZustand = { ...regionStart(BREMEN, P), leerstandBp: bp(50) };
    const w = strom(SEED, 'REGION', 1, '04011');
    expect(regionSchritt(knapp, BREMEN, makro(1), P, w).mietIdx).toBeGreaterThan(
      regionSchritt(regionStart(BREMEN, P), BREMEN, makro(1), P, w).mietIdx,
    );
  });

  it('Angebotsdruck nähert sich dem Zielwert der Phase', () => {
    const z: RegionZustand = { ...regionStart(BREMEN, P), phase: 'TAL', angebotsdruckBp: bp(1_000) };
    const n = regionSchritt(z, BREMEN, makro(1), P, strom(SEED, 'REGION', 1, '04011'));
    expect(n.angebotsdruckBp).toBeGreaterThan(1_000);
    expect(n.angebotsdruckBp).toBeLessThanOrEqual(P.druckBp.TAL);
    expect(P.druckBp.KORREKTUR).toBeGreaterThan(P.druckBp.BOOM);
    expect(P.druckBp.TAL).toBeGreaterThan(P.druckBp.BOOM);
  });
});

describe('Phasenautomat v1', () => {
  it.each([
    ['ERHOLUNG', 350, 'BOOM'],
    ['ERHOLUNG', 150, 'ERHOLUNG'],
    ['ERHOLUNG', -250, 'KORREKTUR'],
    ['BOOM', 900, 'UEBERHITZUNG'],
    ['BOOM', 50, 'ERHOLUNG'],
    ['UEBERHITZUNG', 700, 'UEBERHITZUNG'],
    ['UEBERHITZUNG', 500, 'BOOM'],
    ['UEBERHITZUNG', -300, 'KORREKTUR'],
    ['KORREKTUR', -100, 'KORREKTUR'],
    ['KORREKTUR', 50, 'TAL'],
    ['TAL', -250, 'KORREKTUR'],
    ['TAL', 150, 'ERHOLUNG'],
    ['TAL', 0, 'TAL'],
  ] as const)('%s bei %i Basispunkten Jahrestrend → %s', (von, trend, nach) => {
    expect(naechstePhase(von, trend, P)).toBe(nach);
  });
});

describe('Engine B03 (Strom REGION)', () => {
  it('überspringt den Schritt ohne Welt; ohne Makro startet die Makro-Engine zuerst, dann läuft die Region', () => {
    const s = { ...neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT }), makro: null };
    const n0 = monatsSchritt(s, WELT);
    expect(n0.makro).not.toBeNull();
    expect(n0.regionen.R01?.natPreisIdxVor).toBe(n0.makro?.preisIdxNat);
    const ohneWelt = mitMakro(s);
    expect(monatsSchritt(ohneWelt, null).regionen).toEqual(ohneWelt.regionen);
  });

  it('schreibt Zustand je Region und ist deterministisch', () => {
    const s = mitMakro(neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT }), makro(1));
    const a = monatsSchritt(s, WELT);
    const b = monatsSchritt(s, WELT);
    expect(a.regionen).toEqual(b.regionen);
    expect(a.regionen.R01).not.toEqual(s.regionen.R01);
    // Die Makro-Engine läuft vor der Region: Vormonatswert der Region ist der neue nationale Index.
    expect(a.regionen.R01?.natPreisIdxVor).toBe(a.makro?.preisIdxNat);
    expect(pruefeInvarianten(a)).toEqual([]);
  });

  it('initialisiert fehlende Regionen beim ersten Schritt aus der Welt (Schema-1-Spielstand) und bindet den Welt-Hash', () => {
    const s = mitMakro(neuesSpiel({ profilId: 'S1', seed: SEED }), makro(1.02));
    expect(s.meta.weltHash).toBeNull();
    const n = monatsSchritt(s, WELT);
    expect(Object.keys(n.regionen)).toEqual(['R01', 'R02']);
    expect(n.meta.weltHash).toBe(WELT.hash);
    // Lazy-Start nimmt den aktuellen Makro-Index als Basis: kein Sprung durch Vorgeschichte.
    expect(n.regionen.R01?.natPreisIdxVor).toBe(n.makro?.preisIdxNat);
    expect(n.regionen.R01?.natPreisIdxVor).toBeGreaterThan(makro(1.01).preisIdxNat);
  });

  it('hält die Invarianten über 120 Monate mit steigendem nationalem Index', () => {
    let s = mitMakro(neuesSpiel({ profilId: 'S4', seed: SEED, welt: WELT }));
    for (let i = 1; i <= 120; i++) {
      s = monatsSchritt({ ...s, makro: makro(1 + i * 0.003) }, WELT);
      expect(pruefeInvarianten(s)).toEqual([]);
    }
    expect(s.regionen.R01?.preisIdx).toBeGreaterThan(10_000);
  });
});

describe('Regionsindizes ganzzahlig, Basis 10 000 (Z6)', () => {
  it('ein Monat nach Spielstart: Bremer Preisindex ändert sich nur wenig, kein Sprung', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
    expect(s.regionen.R01?.preisIdx).toBe(10_000);
    const n = monatsSchritt(s, WELT);
    const delta = (n.regionen.R01?.preisIdx ?? 0) - (s.regionen.R01?.preisIdx ?? 0);
    expect(Math.abs(delta)).toBeLessThan(300);
    expect(Math.abs((n.regionen.R01?.mietIdx ?? 0) - 10_000)).toBeLessThan(300);
  });

  it('nach 120 Monaten sind alle Regionsindizes Integer (Property über Seeds)', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9a-f]{32}$/), (seed) => {
        let s = neuesSpiel({ profilId: 'S4', seed, welt: WELT });
        for (let i = 0; i < 120; i++) s = monatsSchritt(s, WELT);
        for (const z of Object.values(s.regionen)) {
          expect(Number.isInteger(z.preisIdx)).toBe(true);
          expect(Number.isInteger(z.mietIdx)).toBe(true);
          expect(Number.isInteger(z.natPreisIdxVor)).toBe(true);
        }
      }),
      { numRuns: 5 },
    );
  });
});

describe('explain und Registry', () => {
  it('Rechenweg des Kaufpreisfaktors stimmt mit kaufpreisfaktor() überein und markiert Schätzung', () => {
    const z: RegionZustand = { ...regionStart(BREMEN, P), preisIdx: 10_700, mietIdx: 10_300 };
    const k = erklaereKaufpreisfaktor(BREMEN, z);
    expect(Math.round(k.wert * 100)).toBe(kaufpreisfaktor(BREMEN, z));
    expect(k.enthaeltSchaetzung).toBe(true);
    expect(k.herleitung.map((p) => p.schluessel)).toContain('eingabe.preisJeM2');
  });

  it('jeder Regionsparameter hat Status, Quelle und Stand; Geschätztes verweist aufs Lücken-Register', () => {
    for (const par of Object.values(REGION_PARAMETER)) {
      expect(['BELEGT', 'ABGELEITET', 'GESCHÄTZT', 'DESIGN']).toContain(par.status);
      expect(par.quelle.length).toBeGreaterThan(0);
      expect(par.stand).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (par.status === 'GESCHÄTZT') expect(par.luecke).toMatch(/^LR-\d+$/);
    }
  });

  it('Beta nach 02 §2.2: A/B über 1, C/D zwischen 0,6 und 1', () => {
    expect(P.beta.A).toBeGreaterThan(1);
    expect(P.beta.B).toBeGreaterThan(1);
    for (const k of ['C', 'D'] as const) {
      expect(P.beta[k]).toBeGreaterThanOrEqual(0.6);
      expect(P.beta[k]).toBeLessThanOrEqual(1);
    }
  });
});
