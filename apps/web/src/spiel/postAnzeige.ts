/**
 * Wie der Posteingang die Nachricht „Monatsabschluss“ zeigt: wie jede andere, ohne Hervorhebung als neu oder gar
 * nicht. Eine Vorliebe dieses Geräts, nicht des Spiels: sie liegt im lokalen Speicher, der Spielstand bleibt gleich.
 */
import type { Nachricht } from '@immo/sim-core';
import { useSyncExternalStore } from 'react';

export type AbschlussAnzeige = 'zeigen' | 'ruhig' | 'aus';
export const ABSCHLUSS_ANZEIGEN: readonly AbschlussAnzeige[] = ['zeigen', 'ruhig', 'aus'];

const SCHLUESSEL = 'immo.post.monatsabschluss';
const hoerer = new Set<() => void>();

export function abschlussAnzeige(): AbschlussAnzeige {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return ABSCHLUSS_ANZEIGEN.includes(roh as AbschlussAnzeige) ? (roh as AbschlussAnzeige) : 'zeigen';
  } catch {
    return 'zeigen';
  }
}

export function setzeAbschlussAnzeige(wert: AbschlussAnzeige) {
  try {
    localStorage.setItem(SCHLUESSEL, wert);
  } catch {
    // Kein Speicher (privater Modus): die Wahl gilt dann nicht über die Sitzung hinaus.
  }
  for (const h of hoerer) h();
}

export function useAbschlussAnzeige(): AbschlussAnzeige {
  return useSyncExternalStore((h) => {
    hoerer.add(h);
    return () => hoerer.delete(h);
  }, abschlussAnzeige);
}

/** Steht die Nachricht im Posteingang? */
export function imPosteingang(n: Nachricht, anzeige: AbschlussAnzeige): boolean {
  return anzeige !== 'aus' || n.code !== 'MONATSABSCHLUSS';
}

/** Gilt die Nachricht als neu (fett, im Zähler „neu“)? */
export function alsNeu(n: Nachricht, anzeige: AbschlussAnzeige): boolean {
  return !n.gelesen && (anzeige === 'zeigen' || n.code !== 'MONATSABSCHLUSS');
}
