import { describe, expect, it } from 'vitest';
import { interpoliereBp } from './interpolation.ts';
import { BAUZINS_STUETZSTELLEN } from './reihen.ts';

describe('interpoliereBp', () => {
  it('liefert Stützstellen exakt', () => {
    expect(interpoliereBp(BAUZINS_STUETZSTELLEN, 2009, 1)).toBe(450);
    expect(interpoliereBp(BAUZINS_STUETZSTELLEN, 2026, 11)).toBe(430);
  });
  it('interpoliert linear zwischen 2018 und 2020', () => {
    expect(interpoliereBp(BAUZINS_STUETZSTELLEN, 2019, 1)).toBe(200);
  });
  it('hält Randwerte außerhalb', () => {
    expect(interpoliereBp(BAUZINS_STUETZSTELLEN, 1980, 6)).toBe(800);
    expect(interpoliereBp(BAUZINS_STUETZSTELLEN, 2030, 1)).toBe(430);
  });
  it('Stützstellen sind aufsteigend und alle GESCHÄTZT', () => {
    const t = BAUZINS_STUETZSTELLEN.map((s) => s.jahr * 12 + s.monat);
    expect(t).toEqual([...t].sort((a, b) => a - b));
    expect(BAUZINS_STUETZSTELLEN.every((s) => s.status === 'GESCHÄTZT')).toBe(true);
  });
});
