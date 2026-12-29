import type { GeschlosseneAkte } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { akteText, dauerDativ, marktSeither } from './akte.ts';

const akte = (teil: Partial<GeschlosseneAkte>) =>
  ({
    monate: 87,
    gewinnCent: 4_120_000,
    eingesetztCent: 6_200_000,
    schnittJeJahrBp: 917,
    marktSeitherBp: null,
    ...teil,
  }) as GeschlosseneAkte;

describe('Geschlossene Akte: Texte', () => {
  it('Dauer im Dativ', () => {
    expect([1, 8, 12, 13, 24, 87].map(dauerDativ)).toEqual([
      '1\u00a0Monat',
      '8\u00a0Monaten',
      '1\u00a0Jahr',
      '1\u00a0Jahr und 1\u00a0Monat',
      '2\u00a0Jahren',
      '7\u00a0Jahren und 3\u00a0Monaten',
    ]);
  });

  it('Gewinn und Verlust, mit Schnitt je Jahr nur, wenn er etwas sagt', () => {
    expect(akteText(akte({})).replaceAll('\u00a0', ' ')).toBe(
      'Nach 7 Jahren und 3 Monaten bleiben dir 41.200 € Gewinn. Im Schnitt sind das 9,2 % im Jahr auf die 62.000 €, die du beim Kauf selbst gezahlt hast.',
    );
    expect(
      akteText(akte({ monate: 9, gewinnCent: -900_000 as never, schnittJeJahrBp: null })).replaceAll(
        '\u00a0',
        ' ',
      ),
    ).toBe('Nach 9 Monaten hast du 9.000 € verloren.');
  });

  it('Markt seit dem Verkauf: Richtung in Worten, kleine Bewegungen als „kaum verändert“', () => {
    expect(marktSeither(akte({}), 'Bremen')).toBeNull();
    expect(marktSeither(akte({ marktSeitherBp: 40 }), 'Bremen')).toMatch(/kaum verändert/);
    expect(marktSeither(akte({ marktSeitherBp: -420 }), 'Bremen')?.replaceAll('\u00a0', ' ')).toBe(
      'Seit dem Verkauf sind die Preise in Bremen um 4 % gefallen.',
    );
  });
});
