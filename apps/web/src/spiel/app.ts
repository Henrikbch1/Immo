/** Store-Instanz der App mit dem Autosave-Slot aus `@immo/storage`, dazu der React-Hook. */
import { ladeSpiel, loescheSpiel, speichereSpiel } from '@immo/storage';
import { useSyncExternalStore } from 'react';
import { meldeAusgangImGeraet } from '../challenge/fortschritt.ts';
import { erzeugeSpielStore, neuerSeed, type SpielZustand } from './store.ts';
import { weltDerApp } from './welt.ts';

/** Schlüssel des E2E-Test-Hooks für den Seed (nur im Build `--mode e2e` gelesen). */
export const E2E_SEED_SCHLUESSEL = 'immo.e2e.seed';

/**
 * Test-Hook für E2E (Z06 T9): Nur im Build `vite build --mode e2e` setzt `localStorage[immo.e2e.seed]`
 * (32 Hex-Zeichen) den Seed neuer Spiele. Vite ersetzt `import.meta.env.MODE` beim Bauen, im normalen Build fällt
 * der Zweig weg; dort kommt der Seed immer aus dem Zufall des Geräts. Kein URL-Parameter, damit kein Link und kein
 * Router-Parameter den Seed berührt.
 */
export function seedFuerNeuesSpiel(): string {
  if (import.meta.env.MODE === 'e2e') {
    const fest = localStorage.getItem(E2E_SEED_SCHLUESSEL);
    if (fest && /^[0-9a-f]{32}$/.test(fest)) return fest;
  }
  return neuerSeed();
}

export const spielStore = erzeugeSpielStore(
  {
    laden: () => ladeSpiel('auto'),
    speichern: (stand, monatsanfang, keyframes, rueckblicke) =>
      speichereSpiel('auto', stand, undefined, monatsanfang, { keyframes, rueckblicke }),
    loeschen: () => loescheSpiel('auto'),
  },
  seedFuerNeuesSpiel,
);

// Ende einer Challenge im Gerät festhalten, auch ohne Besuch des Vergleichs (Z21 Review).
spielStore.subscribe(() => meldeAusgangImGeraet(spielStore.get().stand, weltDerApp()));

export function useSpiel(): SpielZustand {
  return useSyncExternalStore(spielStore.subscribe, spielStore.get, spielStore.get);
}
