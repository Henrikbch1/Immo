import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { testReihen } from '../testhelfer/reihen.ts';
import { makroSchritt } from './logik.ts';
import { makroParameter } from './parameter.ts';
import {
  replayBasis,
  replayLuecken,
  replayRegime,
  replayWert,
  replayZustand,
  sichtbareWerte,
  stuetzMonat,
} from './replay.ts';

const R = testReihen();
const P = makroParameter();
const m = (j: number, mo: number) => monthIndex(j, mo);

describe('Replay der Marktreihen (Z19 T2)', () => {
  it('Quartale stehen in der Quartalsmitte, Monate auf sich selbst', () => {
    expect(stuetzMonat('2021-Q1')).toBe(m(2021, 2));
    expect(stuetzMonat('2021-Q4')).toBe(m(2021, 11));
    expect(stuetzMonat('2021-07')).toBe(m(2021, 7));
    expect(() => stuetzMonat('2021-13')).toThrow(RangeError);
  });

  it('gleich der Reihe an jeder Stützstelle (Golden)', () => {
    for (const [p, w] of R.preis.punkte) expect(replayWert(R.preis, stuetzMonat(p))).toBe(w);
    for (const [p, w] of R.bauzins10.punkte) expect(replayWert(R.bauzins10, stuetzMonat(p))).toBe(w);
  });

  it('zwischen Quartalen log-linear: Mitte gleich dem geometrischen Mittel, monoton zwischen monotonen Stützstellen', () => {
    // 2020-Q1 10 000 (Feb.), 2020-Q2 10 200 (Mai): März und April dazwischen, steigend.
    const a = replayWert(R.preis, m(2020, 3)) as number;
    const b = replayWert(R.preis, m(2020, 4)) as number;
    expect(10_000 < a && a < b && b < 10_200).toBe(true);
    expect(a * b).toBeCloseTo(10_000 * 10_200, -2);
    // fallend 2022-Q2 12 100 (Mai) bis 2022-Q3 11 700 (Aug.)
    const c = replayWert(R.preis, m(2022, 6)) as number;
    const d = replayWert(R.preis, m(2022, 7)) as number;
    expect(12_100 > c && c > d && d > 11_700).toBe(true);
  });

  it('außerhalb der Spanne kein Wert, Lücken mit erstem fehlendem Monat', () => {
    expect(replayWert(R.preis, m(2020, 1))).toBeUndefined();
    expect(replayWert(R.preis, m(2023, 12))).toBeUndefined();
    expect(replayLuecken(R, m(2021, 1), m(2023, 11))).toEqual([]);
    expect(replayLuecken(R, m(2021, 1), m(2023, 12))).toEqual([{ reihe: 'preis', ab: m(2023, 12) }]);
    // VPI braucht zwölf Monate Vorlauf für die Jahresrate.
    expect(replayLuecken(R, m(2020, 6), m(2021, 6)).map((l) => l.reihe)).toEqual(['vpi']);
    expect(replayLuecken(null, m(2021, 1), m(2021, 2)).map((l) => l.ab)).toEqual([null, null, null, null]);
  });

  it('Zustand: Indizes auf den Basismonat normiert, Zins exakt, VPI-Rate aus dem Vorjahr', () => {
    const basis = replayBasis(R);
    expect(basis).toBe(m(2023, 11));
    const z = replayZustand(R, basis, m(2021, 1), P);
    expect(z.preisIdxNat).toBe(P.start.preisIdxNat);
    expect(z.mietIdxNat).toBe(P.start.mietIdxNat);
    const fr = replayZustand(R, m(2021, 2), m(2021, 1), P);
    expect(fr.bauzins10Bp).toBe(120);
    expect(fr.preisIdxNat).toBe(Math.round((10_000 * 11_200) / 11_000));
    expect(fr.vpiJahresrateBp).toBe(
      Math.round(((10_000 + 13 * 20 - (10_000 + 20)) * 10_000) / (10_000 + 20)),
    );
    expect(replayZustand(R, m(2021, 1), m(2021, 1), P).vpiIdx).toBe(1_000_000);
  });

  it('Regime: STRESS nach starkem Zinsanstieg, BOOM bei starkem Preisanstieg, sonst NORMAL', () => {
    expect(replayRegime(R, m(2023, 6), P)).toBe('STRESS');
    expect(replayRegime(R, m(2021, 8), P)).toBe('BOOM');
    expect(replayRegime(R, m(2020, 12), P)).toBe('NORMAL');
  });

  it('Wechsel auf das Modell (GEMISCHT) ist stetig: der erste Modellmonat startet im letzten Replay-Zustand', () => {
    const letzt = replayZustand(R, m(2023, 6), m(2021, 1), P);
    const weiter = makroSchritt(
      letzt,
      P,
      strom('00112233445566778899aabbccddeeff', 'MACRO', m(2023, 7)),
      m(2023, 7),
    );
    expect(Math.abs(weiter.bauzins10Bp - letzt.bauzins10Bp)).toBeLessThan(150);
    expect(Math.abs(weiter.preisIdxNat - letzt.preisIdxNat) / letzt.preisIdxNat).toBeLessThan(0.05);
    expect(weiter.vpiIdx).toBeGreaterThan(letzt.vpiIdx as number);
  });

  it('INV-37: die sichtbaren Werte enden immer beim aktuellen Monat, Quartale erst ab ihrer Stützstelle', () => {
    fc.assert(
      fc.property(fc.integer({ min: m(2020, 1), max: m(2024, 6) }), (bis) => {
        for (const r of Object.values(R)) {
          const werte = sichtbareWerte(r, m(2020, 1), bis as MonthIndex);
          for (const w of werte) expect(w.monat).toBeLessThanOrEqual(bis);
          if (r.frequenz === 'quartal' && werte.length > 0) {
            const letzt = werte.at(-1)?.monat as number;
            // Letzter sichtbarer Wert ist eine erreichte Stützstelle.
            expect(r.punkte.some(([p]) => stuetzMonat(p) === letzt)).toBe(true);
          }
        }
      }),
      { numRuns: 60 },
    );
  });
});
