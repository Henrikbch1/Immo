import { describe, expect, it } from 'vitest';
import { STRASSEN, strasseVon } from './strasse.ts';

describe('Straße eines Angebots', () => {
  it('bleibt für dasselbe Angebot gleich und wechselt mit dem Spiel', () => {
    expect(strasseVon('ab12', 'A-R01-5')).toBe(strasseVon('ab12', 'A-R01-5'));
    const andere = Array.from({ length: 50 }, (_, i) => strasseVon(i.toString(16), 'A-R01-5'));
    expect(new Set(andere).size).toBeGreaterThan(15);
  });

  it('verteilt sich breit über alle Namen', () => {
    const zahl = new Map<string, number>();
    for (let i = 0; i < 640; i++) {
      const n = strasseVon('ab12', `A-R${10 + (i % 40)}-${i}`);
      zahl.set(n, (zahl.get(n) ?? 0) + 1);
    }
    expect(zahl.size).toBeGreaterThan(STRASSEN.length * 0.9);
    expect(Math.max(...zahl.values())).toBeLessThan(50);
  });

  it('nennt keine Hausnummer und keinen Namen doppelt', () => {
    for (const n of STRASSEN) expect(n).not.toMatch(/\d/);
    expect(new Set(STRASSEN).size).toBe(STRASSEN.length);
  });
});
