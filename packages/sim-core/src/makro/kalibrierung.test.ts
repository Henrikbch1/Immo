import { describe, expect, it } from 'vitest';
import { strom } from '../kern/zufall.ts';
import { normalZahl } from '../region/logik.ts';
import { MIN_UEBERGAENGE, schaetzeAr1 } from './kalibrierung.ts';

/** Synthetische AR(1)-Reihe mit bekannten Größen. */
function reihe(n: number, kappa: number, mu: number, sigma: number, seed = 'a'): number[] {
  const x = [mu];
  for (let t = 1; t <= n; t++) {
    const prev = x[t - 1] as number;
    x.push(prev + kappa * (mu - prev) + sigma * normalZahl(strom(seed.padEnd(32, '0'), 'MACRO', t)));
  }
  return x;
}

describe('Kalibrierung AR(1) (02 §2.1, Z17 T2)', () => {
  it('findet κ, μ und σ einer langen synthetischen Reihe wieder', () => {
    const r = schaetzeAr1(reihe(6_000, 0.05, 300, 20));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.schaetzung.kappaBp).toBeGreaterThan(300);
    expect(r.schaetzung.kappaBp).toBeLessThan(700);
    expect(Math.abs(r.schaetzung.mu - 300)).toBeLessThan(30);
    expect(Math.abs(r.schaetzung.sigma - 20)).toBeLessThan(2);
    expect(r.schaetzung.status).toBe('ABGELEITET');
    expect(r.schaetzung.rechenweg).toMatch(/Regression/);
  });

  it('ist reproduzierbar: gleiche Reihe, gleicher Hash und gleiche Schätzung; andere Reihe, anderer Hash', () => {
    const a = schaetzeAr1(reihe(300, 0.1, 100, 10));
    const b = schaetzeAr1(reihe(300, 0.1, 100, 10));
    const c = schaetzeAr1(reihe(300, 0.1, 100, 10, 'b'));
    expect(a).toEqual(b);
    if (a.ok && c.ok) expect(a.schaetzung.reihenHash).not.toBe(c.schaetzung.reihenHash);
  });

  it('Leerzustand: zu kurze, konstante, ungültige und nicht zurückkehrende Reihen ergeben einen Grund statt einer Zahl', () => {
    const kurz = schaetzeAr1([1, 2, 3]);
    expect(kurz.ok).toBe(false);
    if (!kurz.ok) expect(kurz.grund).toMatch(/Z19/);
    expect(schaetzeAr1(new Array(MIN_UEBERGAENGE + 1).fill(5)).ok).toBe(false);
    expect(schaetzeAr1([...new Array(MIN_UEBERGAENGE).fill(1), Number.NaN]).ok).toBe(false);
    const wachsend = Array.from({ length: 200 }, (_, i) => i * i);
    expect(schaetzeAr1(wachsend).ok).toBe(false);
  });
});
