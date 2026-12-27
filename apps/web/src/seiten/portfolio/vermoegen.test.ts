import { portfolio } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { portfolioFixture } from '../../../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { BALKEN_MAX, vermoegen } from './vermoegen.ts';

const zeilen = (n: number) => {
  const { s, welt } = portfolioFixture(n);
  return portfolio(s, welt);
};

describe('Vermögen je Objekt (S-20)', () => {
  it('dein Anteil und Restschuld ergeben zusammen den Marktwert der Summenleiste', () => {
    const p = zeilen(5);
    const v = vermoegen(p.zeilen);
    expect(v.balken).toHaveLength(5);
    expect(v.summe.schuldCent).toBe(p.summe.restschuld.wert);
    expect(v.summe.deinCent + v.summe.schuldCent).toBe(p.summe.marktwert.wert);
  });

  it('viele Objekte: der letzte Balken fasst den Rest zusammen, nichts geht verloren', () => {
    const p = zeilen(30);
    const v = vermoegen(p.zeilen);
    expect(v.balken).toHaveLength(BALKEN_MAX + 1);
    expect(v.balken.at(-1)?.objekt).toBeNull();
    expect(v.balken.reduce((a, b) => a + b.anzahl, 0)).toBe(30);
    expect(v.balken.reduce((a, b) => a + b.deinCent, 0)).toBe(v.summe.deinCent);
  });

  it('mehr Schuld als Wert: der Anteil ist negativ, der Balken bleibt so lang wie die Schuld', () => {
    const z = zeilen(1).zeilen[0];
    if (!z) throw new Error('Zeile fehlt');
    const [wert, ...rest] = z.werte.WERT;
    if (!wert) throw new Error('Wert fehlt');
    const schuld = z.werte.FINANZIERUNG[0];
    if (!schuld) throw new Error('Schuld fehlt');
    const v = vermoegen([
      {
        ...z,
        werte: {
          ...z.werte,
          WERT: [{ ...wert, wert: 100 }, ...rest],
          FINANZIERUNG: [{ ...schuld, wert: 150 }],
        },
      },
    ]);
    expect(v.balken[0]?.deinCent).toBe(-50);
    expect(v.laengster).toBe(150);
  });
});
