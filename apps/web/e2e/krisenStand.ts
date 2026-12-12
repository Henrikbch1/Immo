/**
 * E2E-Stände für die Krise (Z17): Objekt O1 mit Darlehen L1 (Stand aus Z15), das Girokonto auf `giroCent` und `monate` Monate
 * gerechnet, damit die Stufen der Krise ohne lange Vorgeschichte erreicht sind. Offene Hinweise sind angenommen, damit „Weiter“
 * nicht anhält.
 */
import { bucheSofort, monatsSchritt, type Spielstand } from '@immo/sim-core';
import { weltDerApp } from '../src/spiel/welt.ts';
import { standMitBindungsende } from './anschlussStand.ts';
import { entsperrePost, verpacke } from './bestandStand.ts';

export function standMitKrise(
  giroCent: number,
  monate = 4,
): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const { stand } = standMitBindungsende(36);
  let s = bucheSofort(stand, { art: 'KORREKTUR', betragCent: giroCent - stand.konten.giroCent });
  for (let i = 0; i < monate; i++) s = monatsSchritt(s, welt);
  return verpacke(entsperrePost(s));
}
