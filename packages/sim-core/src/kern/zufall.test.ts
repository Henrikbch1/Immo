import { describe, expect, it } from 'vitest';
import { rand, randInt, strom } from './zufall.ts';

describe('Zählerbasierter Zufall', () => {
  it('ist reproduzierbar und unabhängig von Aufrufreihenfolge', () => {
    const a = rand(4817, 'offers', 322, 'o1', 0);
    rand(4817, 'events', 322, 'x', 3);
    expect(rand(4817, 'offers', 322, 'o1', 0)).toBe(a);
  });

  it('Goldwerte bleiben stabil (Determinismus über Engines)', () => {
    expect(rand(1, 'test', 0, 0, 0)).toMatchInlineSnapshot(`0.38054949797128645`);
    expect(rand(4817, 'macro', 322, 'de', 7)).toMatchInlineSnapshot(`0.44606740303633263`);
  });

  it('liefert Werte in [0, 1) mit plausibler Verteilung', () => {
    let summe = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const x = rand(42, 'test', i % 480, i, 0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      summe += x;
    }
    expect(Math.abs(summe / n - 0.5)).toBeLessThan(0.01);
  });

  it('randInt bleibt in den Grenzen', () => {
    for (let k = 0; k < 1000; k++) {
      const w = randInt(7, 'test', 1, 1, 3, 9, k);
      expect(w).toBeGreaterThanOrEqual(3);
      expect(w).toBeLessThanOrEqual(9);
    }
  });
});

describe('strom (benannte Zufallsströme, 02 §1.6)', () => {
  it('ist rein: gleiche Eingaben, gleiche Ziehung', () => {
    expect(strom('abc', 'MACRO', 5, 'x').zahl(3)).toBe(strom('abc', 'MACRO', 5, 'x').zahl(3));
  });

  it('Seed, Name, Schlüssel und k verschieben die Folge', () => {
    const basis = strom('abc', 'MACRO', 5).zahl();
    expect(strom('abd', 'MACRO', 5).zahl()).not.toBe(basis);
    expect(strom('abc', 'REGION', 5).zahl()).not.toBe(basis);
    expect(strom('abc', 'MACRO', 6).zahl()).not.toBe(basis);
    expect(strom('abc', 'MACRO', 5).zahl(1)).not.toBe(basis);
  });

  it('zahl in [0, 1), ganz in [min, max] und trifft beide Grenzen', () => {
    const gesehen = new Set<number>();
    for (let m = 0; m < 2000; m++) {
      const z = strom('s', 'OFFERS', m).zahl();
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThan(1);
      gesehen.add(strom('s', 'OFFERS', m).ganz(3, 6));
    }
    expect([...gesehen].sort()).toEqual([3, 4, 5, 6]);
  });
});
