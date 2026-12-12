import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { cholesky, korrelationsMatrix, korrelierteInnovationen } from './innovationen.ts';
import { makroSchritt, makroStart } from './logik.ts';
import { makroParameter } from './parameter.ts';
import { matrixZeile, naechstesRegime, REGIME } from './regime.ts';
import { schockOverrides, wendeOverridesAn } from './schocks.ts';
import type { MakroOverride } from './typen.ts';

const P = makroParameter();
const M0 = 323 as MonthIndex;

describe('Regime-Kette (02 §2.1)', () => {
  it('jede Matrixzeile summiert auf 10 000 bp und hat keine negativen Einträge', () => {
    for (const r of REGIME) {
      const z = matrixZeile(r, P.regime);
      expect(z.reduce((a, x) => a + x, 0)).toBe(10_000);
      for (const x of z) expect(x).toBeGreaterThanOrEqual(0);
    }
  });

  it('Übergang nur laut Matrix: Wurf unter der Diagonalschwelle bleibt, sonst kategorial', () => {
    const q = P.regime;
    expect(naechstesRegime('NORMAL', 0, q)).toBe('NORMAL');
    expect(naechstesRegime('NORMAL', 0.9999, q)).toBe('STRESS');
    expect(naechstesRegime('STRESS', 0, q)).toBe('NORMAL');
    expect(naechstesRegime('BOOM', 0.5, q)).toBe('BOOM');
    // Genau die Grenze: Zeile NORMAL = [9880, 50, 70]
    expect(naechstesRegime('NORMAL', 9879 / 10_000, q)).toBe('NORMAL');
    expect(naechstesRegime('NORMAL', 9881 / 10_000, q)).toBe('BOOM');
    expect(naechstesRegime('NORMAL', 9931 / 10_000, q)).toBe('STRESS');
  });

  it('Property: ein Schritt wechselt das Regime nie außerhalb der Matrix (Einträge 0 sind unmöglich)', () => {
    const q = { ...P.regime, p: { ...P.regime.p, normalBoom: 0, boomStress: 0 } };
    fc.assert(
      fc.property(fc.double({ min: 0, max: 0.999999, noNaN: true }), (u) => {
        expect(naechstesRegime('NORMAL', u, q)).not.toBe('BOOM');
        expect(naechstesRegime('BOOM', u, q)).not.toBe('STRESS');
      }),
    );
  });

  it('Regimeverteilung über 200 Pfade zu je 40 Jahren: NORMAL überwiegt, BOOM und STRESS kommen vor', () => {
    const n = { NORMAL: 0, BOOM: 0, STRESS: 0 };
    for (let k = 0; k < 40; k++) {
      let z = makroStart(P);
      for (let m = 0; m < 480; m++) {
        z = makroSchritt(z, P, strom(`s${k}`, 'MACRO', M0 + m), (M0 + m) as MonthIndex);
        n[z.regime ?? 'NORMAL']++;
      }
    }
    expect(n.NORMAL).toBeGreaterThan(n.BOOM + n.STRESS);
    expect(n.BOOM).toBeGreaterThan(0);
    expect(n.STRESS).toBeGreaterThan(0);
  });

  it('INV-18 (Property): derselbe Seed ergibt denselben Pfad, egal in welcher Reihenfolge und wie oft gerechnet wird', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9a-f]{8}$/), fc.integer({ min: 12, max: 60 }), (seed, n) => {
        const lauf = () => {
          let z = makroStart(P);
          for (let m = 0; m < n; m++)
            z = makroSchritt(z, P, strom(seed, 'MACRO', M0 + m), (M0 + m) as MonthIndex);
          return z;
        };
        expect(lauf()).toEqual(lauf());
      }),
      { numRuns: 20 },
    );
  });

  it('kein dauerhafter Drift: der Preisindex liegt nach 40 Jahren in einem breiten Band, der Zins kehrt zurück', () => {
    const ende: number[] = [];
    for (let k = 0; k < 40; k++) {
      let z = makroStart(P);
      for (let m = 0; m < 480; m++) {
        z = makroSchritt(z, P, strom(`b${k}`, 'MACRO', M0 + m), (M0 + m) as MonthIndex);
        expect(z.bauzins10Bp).toBeGreaterThan(50);
        expect(z.bauzins10Bp).toBeLessThan(1200);
      }
      ende.push(z.preisIdxNat);
    }
    ende.sort((a, b) => a - b);
    const median = ende[20] as number;
    expect(median).toBeGreaterThan(15_000);
    expect(median).toBeLessThan(60_000);
    expect(ende[0]).toBeGreaterThan(5000);
  });

  it('STRESS drückt Preise, BOOM hebt sie: mittlere Monatsrate je Regime', () => {
    const summe = { NORMAL: [0, 0], BOOM: [0, 0], STRESS: [0, 0] } as Record<string, number[]>;
    for (let k = 0; k < 40; k++) {
      let z = makroStart(P);
      for (let m = 0; m < 480; m++) {
        const alt = z.preisIdxNat;
        z = makroSchritt(z, P, strom(`r${k}`, 'MACRO', M0 + m), (M0 + m) as MonthIndex);
        const e = summe[z.regime ?? 'NORMAL'] as number[];
        e[0] = (e[0] as number) + (z.preisIdxNat - alt) / alt;
        e[1] = (e[1] as number) + 1;
      }
    }
    const rate = (r: string) => ((summe[r] as number[])[0] as number) / ((summe[r] as number[])[1] as number);
    expect(rate('STRESS')).toBeLessThan(rate('NORMAL'));
    expect(rate('BOOM')).toBeGreaterThan(rate('NORMAL'));
  });
});

describe('Korrelierte Innovationen', () => {
  it('L·Lᵀ ergibt Σ_corr', () => {
    const sigma = korrelationsMatrix(P.regime.corr);
    const l = cholesky(sigma);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const x = l[i]?.reduce((a, v, k) => a + v * (l[j]?.[k] ?? 0), 0) ?? 0;
        expect(x).toBeCloseTo(sigma[i]?.[j] ?? 0, 12);
      }
    }
  });

  it('Σ_corr ist symmetrisch, Zins und Preis negativ, Zins und Inflation positiv', () => {
    const s = korrelationsMatrix(P.regime.corr);
    expect(s[0]?.[1]).toBeGreaterThan(0);
    expect(s[0]?.[2]).toBeLessThan(0);
    expect(s[1]?.[3]).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(s[i]?.[j]).toBe(s[j]?.[i]);
  });

  it('nicht positiv definite Matrix wirft', () => {
    expect(() =>
      cholesky([
        [1, 2],
        [2, 1],
      ]),
    ).toThrow();
  });

  it('ε = L·z: unabhängige z bleiben bei Identität gleich, sonst korreliert', () => {
    const id = cholesky([
      [1, 0],
      [0, 1],
    ]);
    expect(korrelierteInnovationen([0.5, -1], id)).toEqual([0.5, -1]);
    const l = cholesky(korrelationsMatrix(P.regime.corr));
    const e = korrelierteInnovationen([1, 0, 0, 0], l);
    expect(e[0]).toBe(1);
    expect(e[2]).toBeLessThan(0);
  });
});

describe('Overrides und Schocks (Szenario hat Vorrang)', () => {
  const zins = (o: Partial<MakroOverride> = {}): MakroOverride => ({
    var: 'bauzins10',
    op: 'ADD',
    wert: 200,
    ab: 330 as MonthIndex,
    dauer: 4,
    abklingBp: 2000,
    ...o,
  });

  it('ADD verteilt die Stärke auf die Dauer, Summe genau `wert`', () => {
    let ov = [zins()];
    let summe = 0;
    for (let m = 328; m < 334; m++) {
      const r = wendeOverridesAn(ov, 'bauzins10', 0, m as MonthIndex);
      ov = r.overrides;
      summe += r.wert;
    }
    expect(summe).toBe(200);
    expect(ov[0]?.wirkung).toBe(200);
  });

  it('nach der Dauer klingt die Wirkung je Monat um abklingBp ab', () => {
    let ov = [zins({ dauer: 1, wert: 100 })];
    const folge: number[] = [];
    for (let m = 330; m < 334; m++) {
      const r = wendeOverridesAn(ov, 'bauzins10', 0, m as MonthIndex);
      ov = r.overrides;
      folge.push(r.wert);
    }
    expect(folge).toEqual([100, -20, -16, -13]);
  });

  it('SET hält den Wert nur in der Dauer, MUL wirkt im ersten Monat', () => {
    const set: MakroOverride = {
      var: 'preisIdx',
      op: 'SET',
      wert: 8000,
      ab: 330 as MonthIndex,
      dauer: 2,
      abklingBp: 0,
    };
    expect(wendeOverridesAn([set], 'preisIdx', 10_000, 330 as MonthIndex).wert).toBe(8000);
    expect(wendeOverridesAn([set], 'preisIdx', 10_000, 332 as MonthIndex).wert).toBe(10_000);
    const mul: MakroOverride = {
      var: 'preisIdx',
      op: 'MUL',
      wert: 9000,
      ab: 330 as MonthIndex,
      dauer: 3,
      abklingBp: 0,
    };
    expect(wendeOverridesAn([mul], 'preisIdx', 10_000, 330 as MonthIndex).wert).toBe(9000);
    expect(wendeOverridesAn([mul], 'preisIdx', 10_000, 331 as MonthIndex).wert).toBe(10_000);
  });

  it('andere Variablen bleiben unberührt', () => {
    expect(wendeOverridesAn([zins()], 'vpiRate', 280, 330 as MonthIndex).wert).toBe(280);
  });

  it('Zinsschock hebt den Zins im Pfad, drückt den Preis über die Kopplung und klingt zurück', () => {
    const ab = (M0 + 3) as MonthIndex;
    const ohne: number[] = [];
    const mit: number[] = [];
    const preisOhne: number[] = [];
    const preisMit: number[] = [];
    let a = makroStart(P);
    let b = { ...makroStart(P), overrides: schockOverrides('ZINSSCHOCK', ab, P.regime.schock) };
    for (let m = 0; m < 48; m++) {
      const w = strom('zs', 'MACRO', M0 + m);
      a = makroSchritt(a, P, w, (M0 + m) as MonthIndex);
      b = makroSchritt(b, P, w, (M0 + m) as MonthIndex) as typeof b;
      ohne.push(a.bauzins10Bp);
      mit.push(b.bauzins10Bp);
      preisOhne.push(a.preisIdxNat);
      preisMit.push(b.preisIdxNat);
    }
    expect(Math.max(...mit) - Math.max(...ohne)).toBeGreaterThan(100);
    expect(Math.min(...preisMit.slice(12, 24).map((x, i) => x - (preisOhne[12 + i] as number)))).toBeLessThan(
      -300,
    );
  });

  it('Katalog liefert für jeden Schocktyp eine Override-Liste mit der Stärke aus den Parametern', () => {
    const q = P.regime.schock;
    expect(schockOverrides('ZINSSCHOCK', 330 as MonthIndex, q)[0]?.wert).toBe(q.zinsBp);
    expect(schockOverrides('PREISKORREKTUR', 330 as MonthIndex, q)[0]?.wert).toBe(q.preisBp);
    expect(schockOverrides('INFLATIONSSCHUB', 330 as MonthIndex, q, 450)[0]?.wert).toBe(450);
  });
});
