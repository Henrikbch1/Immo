import { describe, expect, it } from 'vitest';
import { bestandSucheAus, letzterReiter, merkeReiter } from './reiter.ts';

function speicher() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('Reiter je Objekt (AK-S21-4)', () => {
  it('Standard ist Überblick, der letzte Reiter bleibt je Objekt erhalten', () => {
    const s = speicher();
    expect(letzterReiter('O1', s)).toBe('ueberblick');
    merkeReiter('O1', 'einheiten', s);
    merkeReiter('O2', 'finanzierung', s);
    expect(letzterReiter('O1', s)).toBe('einheiten');
    expect(letzterReiter('O2', s)).toBe('finanzierung');
    expect(letzterReiter('O3', s)).toBe('ueberblick');
  });

  it('kaputter Speicher oder fremde Werte führen zu „Überblick“', () => {
    const s = speicher();
    s.setItem('immo.bestand.reiter', '{kaputt');
    expect(letzterReiter('O1', s)).toBe('ueberblick');
    s.setItem('immo.bestand.reiter', JSON.stringify({ O1: 'gibtsnicht' }));
    expect(letzterReiter('O1', s)).toBe('ueberblick');
  });

  it('Suchparameter: nur bekannte Reiter', () => {
    expect(bestandSucheAus({ reiter: 'steuern' })).toEqual({ reiter: 'steuern' });
    expect(bestandSucheAus({ reiter: 'x' })).toEqual({});
  });
});
