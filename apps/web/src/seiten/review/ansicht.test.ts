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

describe('Annahmen aus dem Kauf-Review (Z20 T9)', () => {
  const z = (posten: string, ist: number, ursache?: string) =>
    ({
      posten,
      erwartet: { wert: 0 },
      ist: { wert: ist },
      abweichungBp: 0,
      ...(ursache ? { ursache } : {}),
    }) as never;
  const review = (zeilen: never[]) =>
    ({ objektId: 'O1', monate: 12, zeilen, lernfrage: 'PASST', gesehen: false }) as never;

  it('schlägt Mietausfall aus Leerstandsmonaten und Kosten je m² vor, nur bei Abweichung mit Ursache', async () => {
    const { annahmenVorschlag } = await import('./ansicht.ts');
    const v = annahmenVorschlag(
      review([z('LEERSTAND', 2, 'LEERSTAND'), z('HAUSGELD', 13_000, 'HAUSGELD_ABWEICHEND')]),
      65,
      undefined,
    );
    expect(v.map((x) => [x.feld, x.wert])).toEqual([
      ['mietausfallBp', 1_667],
      ['nichtUmlagefJeM2Cent', 200],
    ]);
    expect(v[0]?.kuenftig).toBe('16,7 %');
    expect(annahmenVorschlag(review([z('LEERSTAND', 0), z('HAUSGELD', 13_000)]), 65, undefined)).toEqual([]);
  });
});
