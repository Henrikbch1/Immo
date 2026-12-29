import { referenzregionen } from '@immo/data';
import { describe, expect, it } from 'vitest';
import { landName, nachLaendern } from './laender.ts';

describe('Regionen nach Land (ZL)', () => {
  const gruppen = nachLaendern(referenzregionen);

  it('alle 16 Länder alphabetisch, jede Region genau einmal', () => {
    expect(gruppen).toHaveLength(16);
    expect(gruppen[0]?.name).toBe('Baden-Württemberg');
    expect(gruppen.at(-1)?.name).toBe('Thüringen');
    const ids = gruppen.flatMap((g) => g.regionen.map((r) => r.id));
    expect(new Set(ids).size).toBe(referenzregionen.length);
    expect(ids).toHaveLength(referenzregionen.length);
  });

  it('Regionen im Land alphabetisch, die Vorlage bleibt unverändert', () => {
    expect(gruppen.find((g) => g.land === 'BY')?.regionen.map((r) => r.name)).toEqual([
      'Hof',
      'München',
      'Nürnberg',
      'Regensburg',
    ]);
    expect(referenzregionen[0]?.id).toBe('R01');
  });

  it('die alten Kürzel der Fokusländer haben einen Namen', () => {
    expect([landName('NDS'), landName('NRW'), landName('HB')]).toEqual([
      'Niedersachsen',
      'Nordrhein-Westfalen',
      'Bremen',
    ]);
  });
});
