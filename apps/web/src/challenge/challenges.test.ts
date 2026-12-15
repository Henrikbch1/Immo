/**
 * Replay der Challenges in der echten Welt der App (Z21 T6): jede Musterlösung erreicht den Abschluss mit dem festen
 * Seed ihres Szenarios; gleiche Befehle ergeben denselben Hash; im Ironman gibt es kein Rückgängig.
 */
import { CHALLENGES, challengeSpiel, kernChallenge, spieleMusterloesung } from '@immo/content';
import {
  challengeEntscheidungen,
  challengeErgebnis,
  checkpointsAktiv,
  istIronman,
  pruefeInvarianten,
  rueckgaengig,
  spielstandHash,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../spiel/welt.ts';

const welt = weltDerApp();

describe.each(CHALLENGES)('Challenge $id', (c) => {
  const kern = kernChallenge(c);
  const start = challengeSpiel(c, welt, { ironman: false });

  it('startet mit laufender Frist und ohne Entscheidungen', () => {
    const e = challengeErgebnis(start, welt, kern);
    expect(e?.status).toBe('LAEUFT');
    expect(challengeEntscheidungen(start)).toEqual([]);
    expect(start.meta.challenge?.ende).toBe(start.uhr.monat + c.fristMonate - 1);
  });

  it('die Musterlösung erreicht den Abschluss und hält die Invarianten', () => {
    const lauf = spieleMusterloesung(start, welt, c);
    const e = challengeErgebnis(lauf.stand, welt, kern);
    expect(e?.bedingungen.map((b) => `${b.typ}:${b.erfuellt}`)).toEqual(
      kern.abschluss.map((b) => `${b.typ}:true`),
    );
    expect(e?.erreicht).toBe(true);
    expect(pruefeInvarianten(lauf.stand)).toEqual([]);
    for (const s of lauf.schritte)
      for (const z of s.schritt.zahlen) expect(s.zahlen).toHaveProperty(z.schluessel);
  });

  it('gleicher Start und gleiche Befehle ergeben denselben Hash', () => {
    const a = spieleMusterloesung(start, welt, c).stand;
    const b = spieleMusterloesung(challengeSpiel(c, welt, { ironman: false }), welt, c).stand;
    expect(spielstandHash(a)).toBe(spielstandHash(b));
  });
});

describe('Ironman', () => {
  const c = CHALLENGES.find((x) => x.ironmanErlaubt);
  if (!c) throw new Error('keine Ironman-Challenge');

  it('verweigert Rückgängig und schaltet Checkpoints ab', () => {
    const start = challengeSpiel(c, welt, { ironman: true });
    expect(istIronman(start)).toBe(true);
    expect(checkpointsAktiv(start)).toBe(false);
    const lauf = spieleMusterloesung(start, welt, c);
    expect(rueckgaengig(start, lauf.schritte[0]?.stand ?? start, welt)).toMatchObject({ fehler: 'IRONMAN' });
  });

  it('ist nur erlaubt, wo die Challenge es zulässt', () => {
    const ohne = CHALLENGES.find((x) => !x.ironmanErlaubt);
    if (ohne) expect(() => challengeSpiel(ohne, welt, { ironman: true })).toThrow(/Ironman/);
  });
});
