import { describe, expect, it } from 'vitest';
import { MPB_GILT, reichesSpiel, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { auszeichnungen } from './auszeichnungen.ts';

const WELT = weltMit(MPB_GILT);

describe('Auszeichnungen (sparsam, nur Sorgfalt)', () => {
  it('am Start ist keine erreicht, und es gibt keine für Vermögen oder Tempo', () => {
    const a = auszeichnungen(reichesSpiel(WELT));
    expect(a.map((x) => x.id)).toEqual([
      'SORGFALT_KAEUFE',
      'NKA_FRISTGERECHT',
      'STEUER_FRISTGERECHT',
      'RESERVE_GEHALTEN',
    ]);
    expect(a.some((x) => x.erreicht)).toBe(false);
  });

  it('ein Kauf ohne Prüfung zählt nicht für Sorgfalt', () => {
    const a = auszeichnungen(startMitObjekt(WELT));
    expect(a.find((x) => x.id === 'SORGFALT_KAEUFE')?.ist).toBe(0);
  });
});
