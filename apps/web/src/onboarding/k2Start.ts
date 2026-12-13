import { kapitelPerId, kapitelSpiel } from '@immo/content';
import { K2_SEED, type Spielstand, type Welt } from '@immo/sim-core';
import { weltDerApp } from '../spiel/welt.ts';

/** Startstand des Kapitels K2 (nur für Tests des geführten Einstiegs). */
export function k2Start(welt: Welt = weltDerApp()): Spielstand {
  const k = kapitelPerId('K2');
  if (!k) throw new Error('Kapitel K2 fehlt');
  return kapitelSpiel(k, welt, K2_SEED);
}
