import { bestandsmieteFuer, bestandsmieten } from '@immo/data';
import { describe, expect, it } from 'vitest';
import { formatMiete, MIETKLASSEN_TEXT, mietklasse } from './miete.ts';

describe('Bestandsmiete je Kreis auf der Karte (ZL)', () => {
  it('eine Grenze gehört zur oberen Klasse, jede Klasse hat einen Text', () => {
    expect([0, 549, 550, 749, 750, 899, 900, 2_000].map(mietklasse)).toEqual([0, 0, 1, 2, 3, 3, 4, 4]);
    expect(MIETKLASSEN_TEXT).toHaveLength(5);
    expect(MIETKLASSEN_TEXT[1]).toBe('5,50\u00a0€ bis unter 6,50\u00a0€\u00a0je\u00a0m²');
  });

  it('jede Klasse kommt unter den 400 Kreisen vor, keine enthält mehr als ein Drittel', () => {
    const n = [0, 0, 0, 0, 0];
    for (const b of bestandsmieten) n[mietklasse(b.centJeM2)] = (n[mietklasse(b.centJeM2)] ?? 0) + 1;
    for (const x of n) {
      expect(x).toBeGreaterThan(20);
      expect(x).toBeLessThan(134);
    }
  });

  it('für ein Land zählt das Mittel seiner Kreise, gewichtet mit den Wohnungen', () => {
    expect(formatMiete(bestandsmieteFuer('02')?.centJeM2 ?? 0)).toBe(
      formatMiete(bestandsmieteFuer('02000')?.centJeM2 ?? 0),
    );
    const bayern = bestandsmieteFuer('09')?.centJeM2 ?? 0;
    expect(bayern).toBeGreaterThan(bestandsmieteFuer('14')?.centJeM2 ?? 0);
  });
});
