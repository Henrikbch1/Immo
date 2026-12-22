import { describe, expect, it } from 'vitest';
import type { Buchung } from '../speichern/spielstand.ts';
import { portfolioFixture } from '../testhelfer/portfolio.ts';
import { monatsSchritt } from './monat.ts';

describe('Monatsschritt mit langem Journal (Nachtlauf P-04)', () => {
  it('fasst alte Buchungen kaum an: der Aufwand wächst nicht mit der Spieldauer', () => {
    const { s, welt } = portfolioFixture(3);
    let x = s;
    for (let i = 0; i < 48; i++) x = monatsSchritt(x, welt);
    const grenze = x.uhr.monat - 24;
    const alt = x.journal.filter((b) => b.monat < grenze).length;
    // Buchungen, die älter als zwei Jahre sind, zählen jeden Lesezugriff auf ihren Monat. Das ist unabhängig vom Rechner.
    let zugriffe = 0;
    const journal = x.journal.map((b): Buchung => {
      if (b.monat >= grenze) return b;
      const { monat, ...rest } = b;
      return Object.defineProperty({ ...rest } as Buchung, 'monat', {
        enumerable: true,
        get: () => {
          zugriffe += 1;
          return monat;
        },
      });
    });
    const gezaehlt = monatsSchritt({ ...x, journal }, welt);
    expect(gezaehlt.konten).toEqual(monatsSchritt(x, welt).konten);
    expect(alt).toBeGreaterThan(500);
    expect(zugriffe / alt).toBeLessThan(1);
  });
});
