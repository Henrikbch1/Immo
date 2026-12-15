import { ZIEL_MIT_DATUM } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { ZIEL_VORLAGEN } from './ziele.ts';

describe('Zielvorlagen', () => {
  it('jede Art einmal; Geldziele mit Wert und Jahren, Lernziele mit Anzahl', () => {
    expect(new Set(ZIEL_VORLAGEN.map((v) => v.art)).size).toBe(ZIEL_VORLAGEN.length);
    for (const v of ZIEL_VORLAGEN) {
      if (ZIEL_MIT_DATUM[v.art]) expect(v.jahre).toBeGreaterThan(0);
      else expect(v.anzahl).toBeDefined();
    }
  });

  it('Texte ohne Gedankenstrich', () => {
    for (const v of ZIEL_VORLAGEN) expect(`${v.titel} ${v.text}`).not.toMatch(/[–—]/);
  });
});
