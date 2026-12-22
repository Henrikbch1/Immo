/** Store-Instanz der App mit dem Autosave-Slot aus `@immo/storage`, dazu der React-Hook. */
import {
  type ImmoDb,
  ladeMitRevision,
  leseRevision,
  loescheSpiel,
  speichereNeuenSlot,
  speichereSpiel,
  standardDatenbank,
} from '@immo/storage';
import { useSyncExternalStore } from 'react';
import { meldeAusgangImGeraet } from '../challenge/fortschritt.ts';
import { erzeugeSpielStore, neuerSeed, type Speicher, type SpielZustand } from './store.ts';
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

/** Der Autosave-Slot als `Speicher`; `beiGespeichert` läuft nach jedem gelungenen Speichern. */
export function autosaveSpeicher(
  db: () => ImmoDb = standardDatenbank,
  beiGespeichert: () => void = () => {},
): Speicher {
  return {
    laden: () => ladeMitRevision('auto', db()),
    speichern: async (stand, monatsanfang, keyframes, rueckblicke, pruefung) => {
      const revision = await speichereSpiel(
        'auto',
        stand,
        db(),
        monatsanfang,
        { keyframes, rueckblicke },
        pruefung,
      );
      beiGespeichert();
      return revision;
    },
    loeschen: () => loescheSpiel('auto', db()),
    revision: () => leseRevision('auto', db()),
    sichere: (name, stand, monatsanfang, keyframes, rueckblicke) =>
      speichereNeuenSlot(stand, db(), monatsanfang, { name, keyframes, rueckblicke }),
  };
}

let tabKanal: BroadcastChannel | null = null;

export const spielStore = erzeugeSpielStore(
  autosaveSpeicher(standardDatenbank, () => tabKanal?.postMessage('gespeichert')),
  seedFuerNeuesSpiel,
);

/**
 * Hält mehrere Tabs auf demselben Stand (B-04): Nach jedem Speichern erfahren es die anderen, ein Tab im Hintergrund holt es
 * nach, sobald er sichtbar wird. Ohne `BroadcastChannel` bleibt der Abgleich beim Sichtbarwerden und die Prüfung beim
 * Speichern. Einmal beim Start der App.
 */
export function verbindeTabs(): void {
  const abgleich = () => {
    if (document.visibilityState === 'visible') void spielStore.gleicheTabsAb();
  };
  if (typeof BroadcastChannel === 'function') {
    tabKanal = new BroadcastChannel('immo-spielstand');
    tabKanal.onmessage = abgleich;
  }
  document.addEventListener('visibilitychange', abgleich);
}

// Ende einer Challenge im Gerät festhalten, auch ohne Besuch des Vergleichs (Z21 Review).
spielStore.subscribe(() => meldeAusgangImGeraet(spielStore.get().stand, weltDerApp()));

export function useSpiel(): SpielZustand {
  return useSyncExternalStore(spielStore.subscribe, spielStore.get, spielStore.get);
}
