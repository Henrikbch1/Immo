/**
 * Merkzettel zum gespeicherten Spiel (Profil, Monat, Kontostand) im `localStorage`. Die Startseite steht, bevor Rechenkern und
 * Spielstand geladen sind (P-03); mit ihm zeigt sie gleich „Weiterspielen“, statt erst „Neues Spiel“ anzubieten und dann
 * umzuspringen. Er ist nur eine Anzeigehilfe: Sobald der Stand geladen ist, gilt allein der.
 */
import type { MonthIndex, Spielstand, StartprofilId } from '@immo/sim-core';
import { PROFIL_TEXTE } from './profilTexte.ts';

export interface Merkzettel {
  profilId: StartprofilId;
  monat: MonthIndex;
  giroCent: number;
}

const SCHLUESSEL = 'immo.merkzettel';

export function merkzettelAus(stand: Spielstand): Merkzettel {
  return { profilId: stand.meta.profilId, monat: stand.uhr.monat, giroCent: stand.konten.giroCent };
}

export function liesMerkzettel(): Merkzettel | null {
  try {
    const m = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Partial<Merkzettel> | null;
    return m &&
      typeof m.profilId === 'string' &&
      Object.hasOwn(PROFIL_TEXTE, m.profilId) &&
      Number.isSafeInteger(m.monat) &&
      Number.isSafeInteger(m.giroCent)
      ? (m as Merkzettel)
      : null;
  } catch {
    return null;
  }
}

/** Nach jeder Änderung des Spiels; ohne Spiel verschwindet der Zettel. */
export function schreibeMerkzettel(stand: Spielstand | null): void {
  try {
    if (stand) localStorage.setItem(SCHLUESSEL, JSON.stringify(merkzettelAus(stand)));
    else localStorage.removeItem(SCHLUESSEL);
  } catch {
    // Ohne `localStorage` (privater Modus) zeigt die Startseite das Spiel erst, wenn es geladen ist.
  }
}
