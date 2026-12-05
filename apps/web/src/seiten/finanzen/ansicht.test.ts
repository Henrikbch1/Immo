import { monthIndex, type Spielstand } from '@immo/sim-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  MPB_GILT,
  monate,
  startMitObjekt,
  weltMit,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { filtereAuszug, kreditAnsicht, laufzeitText } from './ansicht.ts';

const WELT = weltMit(MPB_GILT);
const s: Spielstand = monate(startMitObjekt(WELT), WELT, 5);

describe('filtereAuszug', () => {
  it('AK-S27-1: Σ Buchungen im Zeitraum = Δ Kontostand (Property, ohne Stufen- und Objektfilter)', () => {
    const min = s.journal[0]?.monat ?? 0;
    fc.assert(
      fc.property(fc.integer({ min, max: s.uhr.monat }), fc.integer({ min, max: s.uhr.monat }), (a, b) => {
        const r = filtereAuszug(s, { von: Math.min(a, b) as never, bis: Math.max(a, b) as never });
        expect(r.abgleichMoeglich).toBe(true);
        expect(r.summeCent).toBe(r.deltaCent);
      }),
    );
  });

  it('Stufenfilter: nur Buchungen der Stufe, kein Abgleich mit dem Saldo behauptet', () => {
    const r = filtereAuszug(s, { stufe: 'PRIVAT' });
    expect(r.abgleichMoeglich).toBe(false);
    expect(r.deltaCent).toBeNull();
    expect(r.zeilen.length).toBeGreaterThan(0);
    expect(r.zeilen.length).toBeLessThan(s.journal.length);
  });

  it('Zeilen: neueste zuerst', () => {
    const r = filtereAuszug(s, {});
    expect(r.zeilen[0]?.monat ?? 0).toBeGreaterThanOrEqual(r.zeilen.at(-1)?.monat ?? 0);
  });

  it('10.000 Buchungen: Filter unter 100 ms (AK-S27-4)', () => {
    const viel = {
      journal: Array.from({ length: 10_000 }, (_, i) => ({
        ...(s.journal[1] as object),
        monat: monthIndex(2026, 1) + (i % 24),
      })),
    } as unknown as Spielstand;
    const t0 = performance.now();
    filtereAuszug(viel, { stufe: 'PRIVAT', von: monthIndex(2026, 3), bis: monthIndex(2027, 1) });
    expect(performance.now() - t0).toBeLessThan(100);
  });
});

describe('kreditAnsicht (AK-S28-2)', () => {
  it('Summenzeile ist die Summe der Darlehen', () => {
    const k = kreditAnsicht(s);
    expect(k.summe.restschuldCent).toBe(k.darlehen.reduce((a, d) => a + d.restschuldCent, 0));
  });
  it('Laufzeit in Jahren und Monaten', () => {
    expect(laufzeitText(147)).toBe('12 Jahre 3 Monate');
    expect(laufzeitText(12)).toBe('1 Jahr');
    expect(laufzeitText(0)).toBe('0 Monate');
  });
});
