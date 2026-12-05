import { kaufReview } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { mitBestandsmieter, TEST_WELT } from '../vermietung/testHilfe.ts';
import { LERNFRAGE_TEXT, POSTEN_TEXT, sortiereZeilen, URSACHE_TEXT } from './ansicht.ts';

describe('Review-Ansicht', () => {
  it('alle Texte sind ohne Gedankenstrich und ohne Mittelpunkt', () => {
    const alle = [
      ...Object.values(POSTEN_TEXT),
      ...Object.values(URSACHE_TEXT),
      ...Object.values(LERNFRAGE_TEXT).flatMap((l) => [l.titel, l.text]),
    ];
    for (const t of alle) expect(t).not.toMatch(/[–—]| · /);
  });

  it('Zeilen mit Ursache stehen vor den ruhigen', () => {
    const s = monate(mitBestandsmieter(), TEST_WELT, 6);
    const r = kaufReview(s, 'O1');
    if (!r) throw new Error('kein Review');
    const sortiert = sortiereZeilen(r);
    expect(sortiert).toHaveLength(r.zeilen.length);
    const erstesOhne = sortiert.findIndex((z) => !z.ursache);
    if (erstesOhne >= 0) expect(sortiert.slice(erstesOhne).every((z) => !z.ursache)).toBe(true);
  });
});
