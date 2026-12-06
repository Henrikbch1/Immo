import { pruefeErhoehung, type Spielstand } from '@immo/sim-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { vermieteteWohnung, WELT_BREMEN } from '../einheit/testHilfe.ts';
import { passt, zaehle, zeilen } from './ansicht.ts';
import { filterAus } from './filter.ts';

const mitVertrag = (s: Spielstand, aenderung: Partial<Spielstand['mietvertraege'][string]>): Spielstand => {
  const mv = s.mietvertraege.MV1;
  if (!mv) throw new Error('MV1');
  return { ...s, mietvertraege: { ...s.mietvertraege, MV1: { ...mv, ...aenderung } } };
};

describe('Einheiten und Mieter (S-39)', () => {
  it('Zeile mit Objekt, Vertragsart und „Erhöhung jetzt möglich“ nach Ablauf der Sperrfrist', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const [z] = zeilen(s, WELT_BREMEN);
    expect(z).toMatchObject({ id: 'E1', objektId: expect.any(String), art: 'STANDARD', mvId: 'MV1' });
    expect(z?.erhoehung.jetzt).toBe(true);
    expect(z?.erhoehung.potenzialCent).toBeGreaterThan(0);
    expect(zaehle(zeilen(s, WELT_BREMEN))).toMatchObject({ alle: 1, erhoehung: 1, rueckstand: 0, leer: 0 });
  });

  it('Sperrfrist: nicht jetzt, aber mit Monat des frühesten Versands', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const frisch = mitVertrag(s, { letzteErhoehung: s.uhr.monat });
    const [z] = zeilen(frisch, WELT_BREMEN);
    expect(z?.erhoehung.jetzt).toBe(false);
    expect(z?.erhoehung.ab).toBe(
      pruefeErhoehung(frisch, WELT_BREMEN, 'MV1', frisch.uhr.monat).fruehesterVersand,
    );
  });

  it('Rückstand und Staffel: Filter greifen, Staffel ist nie „Erhöhung jetzt möglich“', () => {
    const s = mitVertrag(vermieteteWohnung(WELT_BREMEN), { rueckstandCent: 5_000 as never, art: 'STAFFEL' });
    const [z] = zeilen(s, WELT_BREMEN);
    if (!z) throw new Error('Zeile');
    expect(passt(z, 'rueckstand')).toBe(true);
    expect(passt(z, 'erhoehung')).toBe(false);
    expect(passt(z, 'leer')).toBe(false);
  });

  it('AK-S39-1 (Property): Filter „Erhöhung jetzt möglich“ entspricht genau den zulässigen Wegen aus pruefeErhoehung', () => {
    const basis = vermieteteWohnung(WELT_BREMEN);
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 15_000, max: 120_000 }),
        fc.constantFrom('STANDARD', 'STAFFEL', 'INDEX') as fc.Arbitrary<'STANDARD' | 'STAFFEL' | 'INDEX'>,
        fc.option(fc.integer({ min: -30, max: 0 }), { nil: undefined }),
        (n, miete, art, erhoeht) => {
          const s0 = monate(basis, WELT_BREMEN, n % 4);
          const s = mitVertrag(s0, {
            kaltmieteCent: miete as never,
            art,
            ...(art === 'INDEX' ? { indexBasis: 990_000 } : {}),
            ...(erhoeht !== undefined ? { letzteErhoehung: (s0.uhr.monat + erhoeht) as never } : {}),
          });
          const [z] = zeilen(s, WELT_BREMEN);
          const p = pruefeErhoehung(s, WELT_BREMEN, 'MV1', s.uhr.monat);
          expect(z && passt(z, 'erhoehung')).toBe(p.wege.some((w) => w.zulaessig));
        },
      ),
      { numRuns: 40 },
    );
  });

  it('Filter in der URL: nur bekannte Werte, „alle“ ist der Standard', () => {
    expect(filterAus({ filter: 'rueckstand' })).toEqual({ filter: 'rueckstand' });
    expect(filterAus({ filter: 'alle' })).toEqual({});
    expect(filterAus({ filter: 'quatsch' })).toEqual({});
  });
});
