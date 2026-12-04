import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type AngebotWahrheit, MANGEL_CODES } from '../angebote/typen.ts';
import { bp, cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import { regionStart } from '../region/logik.ts';
import { regionParameter } from '../region/parameter.ts';
import type { RegionZustand } from '../region/typen.ts';
import type { RegionStatisch } from '../welt/typen.ts';
import { BEWERTUNG_PARAMETER, baujahrklasse } from './parameter.ts';
import { erklaereWertKern, wertKern } from './wertkern.ts';

/** Bremer Startwerte der Welt wie in region.test.ts (ETW 2.520 €/m², Miete 11,50 €/m², GESCHÄTZT). */
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const START: RegionZustand = regionStart(BREMEN, regionParameter());

/** 70 m², Baujahr 1960, Zustand GUT, Mikrolage Durchschnitt, Marktmiete = 70 × 11,50 €. */
const BEISPIEL: AngebotWahrheit = {
  flaecheM2x100: 7_000,
  istMieteCent: cents(75_000),
  marktmieteCent: cents(80_500),
  baujahr: 1960,
  zustand: 'GUT',
  maengel: [],
  hausgeldCent: cents(28_000),
  mikrolageBp: bp(10_000),
};

const wahrheit = fc.record({
  flaecheM2x100: fc.integer({ min: 2_500, max: 16_000 }),
  istMieteCent: fc.integer({ min: 20_000, max: 200_000 }).map(cents),
  marktmieteCent: fc.integer({ min: 20_000, max: 200_000 }).map(cents),
  baujahr: fc.integer({ min: 1_890, max: 2_024 }),
  zustand: fc.constantFrom('GUT' as const, 'MITTEL' as const, 'SCHLECHT' as const),
  maengel: fc.array(
    fc.record({
      code: fc.constantFrom(...MANGEL_CODES),
      kostenCent: fc.integer({ min: 0, max: 3_000_000 }).map(cents),
    }),
    { maxLength: 5 },
  ),
  hausgeldCent: fc.integer({ min: 0, max: 100_000 }).map(cents),
  mikrolageBp: fc.integer({ min: 7_000, max: 13_000 }).map(bp),
});

describe('wertKern (02 §2.16)', () => {
  it('Beispiel nach der Formel aus 02 §2.16 mit den Registry-Werten (ω·Vergleich + (1−ω)·Ertrag)', () => {
    const omega = pw('val.omega.ETW') / 10_000;
    const vergleich = 70 * 252_000 * (pw('val.alter.NACHKRIEG') / 10_000);
    const ertrag =
      (80_500 * 12 * (1 - pw('val.bewirtschaftung') / 10_000)) / (pw('val.liegenschaftszins.A') / 10_000);
    const erwartet = Math.round(omega * vergleich + (1 - omega) * ertrag);
    expect(wertKern(BREMEN, START, BEISPIEL)).toBe(erwartet);
  });

  it('Stau je Zustand und Mängel mindern den Wert um ihren Betrag', () => {
    const gut = wertKern(BREMEN, START, BEISPIEL);
    const schlecht = wertKern(BREMEN, START, { ...BEISPIEL, zustand: 'SCHLECHT' });
    expect(gut - schlecht).toBe(70 * pw('val.stau.SCHLECHT'));
    const mitMangel = wertKern(BREMEN, START, {
      ...BEISPIEL,
      maengel: [{ code: 'FEUCHTE', kostenCent: cents(700_000) }],
    });
    expect(gut - mitMangel).toBe(700_000);
  });

  it('Wert folgt dem Regionspreis: fällt der Preisindex, fällt der Wert (INV-19, Property)', () => {
    fc.assert(
      fc.property(wahrheit, fc.integer({ min: 5_000, max: 9_999 }), (w, idx) => {
        const runter = { ...START, preisIdx: idx };
        expect(wertKern(BREMEN, runter, w)).toBeLessThanOrEqual(wertKern(BREMEN, START, w));
      }),
      { numRuns: 200 },
    );
  });

  it('Wert ist positiv und nie unter der Untergrenze (Anteil des Vergleichswerts)', () => {
    fc.assert(
      fc.property(wahrheit, (w) => {
        const wert = wertKern(BREMEN, START, w);
        expect(wert).toBeGreaterThan(0);
        const vergleich =
          (w.flaecheM2x100 / 100) *
          252_000 *
          (w.mikrolageBp / 10_000) *
          (pw(`val.alter.${baujahrklasse(w.baujahr)}`) / 10_000);
        expect(wert).toBeGreaterThanOrEqual(Math.floor((vergleich * pw('val.untergrenze')) / 10_000));
      }),
      { numRuns: 300 },
    );
  });

  it('explain: Rechenweg ergibt denselben Wert und nennt die Parameter (Property)', () => {
    fc.assert(
      fc.property(wahrheit, (w) => {
        const k = erklaereWertKern(BREMEN, START, w);
        expect(k.wert).toBe(wertKern(BREMEN, START, w));
        expect(k.parameter).toContain('val.omega.ETW');
        expect(k.enthaeltSchaetzung).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it('Baujahresklassen nach den DESIGN-Grenzen', () => {
    expect(baujahrklasse(1948)).toBe('ALTBAU');
    expect(baujahrklasse(1949)).toBe('NACHKRIEG');
    expect(baujahrklasse(1979)).toBe('MODERN');
    expect(baujahrklasse(2000)).toBe('JUNG');
  });

  it('Mix der Alterfaktoren trifft im Mittel den Regionspreis (Gewichte offers.baujahr.anteil, ±2 %)', () => {
    let mittel = 0;
    for (const k of ['ALTBAU', 'NACHKRIEG', 'MODERN', 'JUNG'] as const) {
      mittel += pw(`offers.baujahr.anteil.${k}`) * pw(`val.alter.${k}`);
    }
    expect(mittel / 1e8).toBeCloseTo(1, 1);
    expect(Math.abs(mittel / 1e8 - 1)).toBeLessThan(0.02);
  });

  it('jeder Bewertungsparameter hat Status, Quelle und Stand; Geschätztes verweist aufs Lücken-Register', () => {
    for (const par of Object.values(BEWERTUNG_PARAMETER)) {
      expect(['BELEGT', 'ABGELEITET', 'GESCHÄTZT', 'DESIGN']).toContain(par.status);
      expect(par.quelle.length).toBeGreaterThan(0);
      expect(par.stand).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (par.status === 'GESCHÄTZT') expect(par.luecke).toMatch(/^LR-\d+$/);
    }
    // ω ETW = 0,7 laut 02 §2.16 [DES].
    expect(BEWERTUNG_PARAMETER['val.omega.ETW'].wert).toBe(7_000);
    expect(BEWERTUNG_PARAMETER['val.omega.ETW'].status).toBe('DESIGN');
  });
});
