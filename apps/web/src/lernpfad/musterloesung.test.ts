/**
 * Replay der Musterlösungen in der echten Welt der App (Z18 T3): jede Musterlösung erreicht alle Lernziele ihres
 * Kapitels mit dem Seed des Szenarios; jede Zahl der Erklärschritte kommt aus dem Kern.
 */
import { KAPITEL, kapitelSpiel, kernLernziel, spieleMusterloesung } from '@immo/content';
import { kapitelAbgeschlossen, lernzielStand, pruefeInvarianten, spielstandHash } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../spiel/welt.ts';

const SEED = '00112233445566778899aabbccddeeff';
const welt = weltDerApp();

describe.each(KAPITEL)('Musterlösung $id', (k) => {
  const start = kapitelSpiel(k, welt, SEED);
  const ziele = k.lernziele.map(kernLernziel);

  it('startet mit unerfüllten Lernzielen und dem Szenario im Spielstand', () => {
    expect(lernzielStand(start, ziele).some((z) => z.erreicht)).toBe(false);
    expect(start.meta.szenario?.id).toBe(k.szenario);
    expect(kapitelAbgeschlossen(start, ziele)).toBe(false);
  });

  it('erreicht alle Lernziele und hält die Invarianten', () => {
    const lauf = spieleMusterloesung(start, welt, k);
    expect(lernzielStand(lauf.stand, ziele).map((z) => `${z.id}:${z.erreicht}`)).toEqual(
      ziele.map((z) => `${z.id}:true`),
    );
    expect(kapitelAbgeschlossen(lauf.stand, ziele)).toBe(true);
    expect(pruefeInvarianten(lauf.stand)).toEqual([]);
  });

  it('jede Zahl der Schritte stammt aus dem Kern, der Lauf ist reproduzierbar', () => {
    const a = spieleMusterloesung(start, welt, k);
    const b = spieleMusterloesung(kapitelSpiel(k, welt, SEED), welt, k);
    expect(spielstandHash(a.stand)).toBe(spielstandHash(b.stand));
    for (const s of a.schritte)
      for (const z of s.schritt.zahlen) expect(s.zahlen).toHaveProperty(z.schluessel);
  });

  it('der Szenario-Seed gilt unabhängig vom Spiel-Seed (fester Markt)', () => {
    const anders = kapitelSpiel(k, welt, 'ffeeddccbbaa99887766554433221100');
    expect(anders.meta.seed).toBe(start.meta.seed);
  });
});
