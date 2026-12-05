/**
 * Fortschritt im Szenario K2, je Spiel (Seed) auf dem Gerät: abgeschlossene Musterprüfungen, gesehene Hinweise je
 * Bildschirm und der Schalter „Hinweise aus“. Bewusst nicht im Spielstand: das Spiel rechnet nicht damit, und der
 * Spielstand braucht dafür keine neue Schema-Version.
 */
import { useSyncExternalStore } from 'react';
import type { Bildschirm, Fortschritt } from './skript.ts';

interface Gespeichert {
  muster: (1 | 2 | 3)[];
  gesehen: Bildschirm[];
  aus: boolean;
}

const hoerer = new Set<() => void>();
let zwischen: { schluessel: string; roh: string | null; wert: Gespeichert } | null = null;

const schluessel = (seed: string) => `immo.k2.${seed}`;

function lies(seed: string): Gespeichert {
  let roh: string | null = null;
  try {
    roh = localStorage.getItem(schluessel(seed));
  } catch {
    // Kein Speicher (privater Modus): der Fortschritt gilt dann nur für diese Sitzung.
  }
  if (zwischen && zwischen.schluessel === schluessel(seed) && zwischen.roh === roh) return zwischen.wert;
  let wert: Gespeichert = { muster: [], gesehen: [], aus: false };
  try {
    if (roh) wert = { ...wert, ...(JSON.parse(roh) as Partial<Gespeichert>) };
  } catch {
    // Beschädigter Eintrag: ohne Fortschritt weiter.
  }
  zwischen = { schluessel: schluessel(seed), roh, wert };
  return wert;
}

function schreibe(seed: string, wert: Gespeichert) {
  try {
    localStorage.setItem(schluessel(seed), JSON.stringify(wert));
  } catch {
    // siehe oben
  }
  for (const h of hoerer) h();
}

export function leseFortschritt(
  seed: string,
): Fortschritt & { gesehen: readonly Bildschirm[]; aus: boolean } {
  return lies(seed);
}

export function markiereMuster(seed: string, stufe: 1 | 2 | 3) {
  const f = lies(seed);
  if (!f.muster.includes(stufe))
    schreibe(seed, { ...f, muster: [...f.muster, stufe].sort() as (1 | 2 | 3)[] });
}

export function markiereGesehen(seed: string, screen: Bildschirm) {
  const f = lies(seed);
  if (!f.gesehen.includes(screen)) schreibe(seed, { ...f, gesehen: [...f.gesehen, screen] });
}

export function schalteHinweise(seed: string, aus: boolean) {
  schreibe(seed, { ...lies(seed), aus });
}

export function useFortschritt(seed: string | null) {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    () => (seed ? lies(seed) : null),
  );
}
