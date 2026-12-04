import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bp, cents } from '../kern/geld.ts';
import { BEISPIELOBJEKT } from '../speichern/referenz.ts';
import { cfMonatBeiPreis, hoechstpreis } from './hoechstpreis.ts';

const E = { ...BEISPIELOBJEKT, eigenkapital: cents(60_000_00), sollzins: bp(400), anfangstilgung: bp(200) };

describe('Höchstpreis', () => {
  it('erfüllt das Ziel, ein Euro mehr nicht mehr', () => {
    for (const ziel of [-300_00, 0, 100_00]) {
      const h = hoechstpreis(E, cents(ziel));
      expect(cfMonatBeiPreis(E, h)).toBeGreaterThanOrEqual(ziel);
      expect(cfMonatBeiPreis(E, cents(h + 100))).toBeLessThan(ziel);
    }
  });

  it('ist deterministisch und fällt mit einem höheren Ziel', () => {
    expect(hoechstpreis(E, cents(0))).toBe(hoechstpreis(E, cents(0)));
    expect(hoechstpreis(E, cents(200_00))).toBeLessThan(hoechstpreis(E, cents(0)));
  });

  it('Property: der Überschuss fällt mit dem Preis, daher ist der Höchstpreis monoton im Ziel', () => {
    fc.assert(
      fc.property(fc.integer({ min: -500, max: 500 }), fc.integer({ min: 1, max: 300 }), (z, d) => {
        return hoechstpreis(E, cents((z + d) * 100)) <= hoechstpreis(E, cents(z * 100));
      }),
      { numRuns: 20 },
    );
  });

  it('0, wenn schon 1 € Kaufpreis das Ziel verfehlt', () => {
    expect(hoechstpreis(E, cents(1_000_000_00))).toBe(0);
  });
});
