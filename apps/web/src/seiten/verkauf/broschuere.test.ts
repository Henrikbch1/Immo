import type { Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { portfolioFixture } from '../../../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { broschuere, kaeuferZahlen } from './broschuere.ts';

describe('Käuferbroschüre (S-26)', () => {
  const { s, welt } = portfolioFixture(2);
  const id = Object.keys(s.objekte)[0] ?? '';
  const mitMaengeln = (bekannt: boolean): Spielstand => {
    const o = s.objekte[id];
    if (!o) throw new Error('Objekt fehlt');
    const mangel = { code: 'FEUCHTE', kostenCent: 900_000, status: bekannt ? 'BEKANNT' : 'VERDECKT' };
    return { ...s, objekte: { ...s.objekte, [id]: { ...o, maengel: [mangel] as never } } };
  };

  it('nennt bekannte Mängel, verrät verdeckte nie (INV-09)', () => {
    expect(broschuere(mitMaengeln(true), welt, id)?.maengel).toHaveLength(1);
    expect(broschuere(mitMaengeln(false), welt, id)?.maengel).toHaveLength(0);
  });

  it('zählt nur Mieten, die dem Käufer bleiben', () => {
    const b = broschuere(s, welt, id);
    if (!b) throw new Error('Broschüre fehlt');
    const bleibt = b.einheiten
      .filter((e) => e.auszug === null)
      .reduce((a, e) => a + (e.kaltmieteCent ?? 0), 0);
    expect(b.jahresmieteCent).toBe(12 * bleibt);
    expect(bleibt).toBeGreaterThan(0);
  });

  it('rechnet Rendite und Faktor wie in Lektion 43; ohne Miete oder Preis gibt es keine Zahl', () => {
    expect(kaeuferZahlen(720_000, 18_000_000)).toEqual({ renditeBp: 400, faktor: 25 });
    expect(kaeuferZahlen(0, 18_000_000)).toBeNull();
    expect(kaeuferZahlen(720_000, 0)).toBeNull();
  });

  it('ein Objekt, das dir nicht gehört, hat keine Broschüre', () => {
    expect(broschuere(s, welt, 'O99')).toBeNull();
  });
});
