import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { anwenden, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { monthIndex } from '../kern/kalender.ts';
import { monatsSchritt, weiter } from '../zeit/monat.ts';
import { keyframeFaellig, letzterKeyframe, mitKeyframe } from './keyframes.ts';
import { replay } from './replay.ts';
import { type Spielstand, spielstandHash } from './spielstand.ts';

const SEED = '0123456789abcdef0123456789abcdef';

/** Spielt `n` Monate und legt in jedem dritten Monat einen Befehl ab. */
function spiele(
  start: Spielstand,
  n: number,
): { stand: Spielstand; keyframes: ReturnType<typeof mitKeyframe> } {
  let s = start;
  let keyframes = mitKeyframe([], s);
  for (let i = 0; i < n; i++) {
    if (i % 3 === 0)
      s = anwenden(s, befehl(s, { typ: 'reserveSchwelleSetzen', betragCent: 100_000 + i * 1_000 }));
    s = monatsSchritt(s);
    keyframes = mitKeyframe(keyframes, s);
  }
  return { stand: s, keyframes };
}

describe('Keyframes', () => {
  const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });
  it('fällig im Startmonat und alle zwölf Monate', () => {
    expect(keyframeFaellig(s0)).toBe(true);
    const { keyframes } = spiele(s0, 25);
    expect(keyframes.map((k) => k.monat - s0.meta.startMonat)).toEqual([0, 12, 24]);
  });
  it('ein Monat bekommt höchstens einen Keyframe', () => {
    const k1 = mitKeyframe([], s0);
    expect(mitKeyframe(k1, s0)).toBe(k1);
  });
  it('letzterKeyframe liefert den jüngsten bis zum Monat', () => {
    const { keyframes } = spiele(s0, 25);
    expect(letzterKeyframe(keyframes, monthIndex(2027, 12))?.monat).toBe(s0.meta.startMonat + 12);
    expect(letzterKeyframe([], monthIndex(2027, 12))).toBeNull();
  });
});

describe('Replay (INV-23)', () => {
  const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });

  it('vom Start-Keyframe mit dem Log ergibt denselben Hash', () => {
    const { stand } = spiele(s0, 14);
    expect(spielstandHash(replay(s0, stand.befehlslog, stand.uhr.monat))).toBe(spielstandHash(stand));
  });

  it('vom letzten Keyframe mit den Befehlen seither ergibt denselben Hash', () => {
    const { stand, keyframes } = spiele(s0, 29);
    const k = letzterKeyframe(keyframes, stand.uhr.monat);
    if (!k) throw new Error('kein Keyframe');
    expect(k.monat).toBe(s0.meta.startMonat + 24);
    expect(spielstandHash(replay(k.stand, stand.befehlslog, stand.uhr.monat))).toBe(spielstandHash(stand));
  });

  it('Eigenschaft: gleicher Hash für beliebige Länge', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 15 }), (n) => {
        const { stand } = spiele(s0, n);
        expect(spielstandHash(replay(s0, stand.befehlslog, stand.uhr.monat))).toBe(spielstandHash(stand));
      }),
      { numRuns: 8 },
    );
  });

  it('INV-22: BIS_DATUM über zwölf Monate ist bitgleich zu zwölf mal MONAT', () => {
    let a = s0;
    for (let i = 0; i < 12; i++) a = weiter(a, { typ: 'MONAT' }).stand;
    const b = weiter(s0, { typ: 'BIS_DATUM', ziel: monthIndex(2027, 11) }).stand;
    expect(spielstandHash(b)).toBe(spielstandHash(a));
  });
});
