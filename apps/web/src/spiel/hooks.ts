/**
 * Store-Hooks (ZQ T6): Seiten lesen nur, was sie brauchen (`useSpielAuswahl`) und senden Befehle als Wert
 * (`useBefehl`, Fehler kommen als Ergebnis zurück statt als Exception).
 */
import { type BefehlDaten, BefehlFehler, type Fehler } from '@immo/sim-core';
import { useCallback, useRef, useSyncExternalStore } from 'react';
import { spielStore } from './app.ts';
import type { SpielStore, SpielZustand } from './store.ts';

export type BefehlErgebnis = { ok: true } | { ok: false; fehler: Fehler };

/**
 * Liest einen Ausschnitt des Spielzustands. Die Komponente rendert nur neu, wenn sich der Ausschnitt ändert
 * (`gleich`, Standard `Object.is`); bei „gleich“ bleibt der vorige Wert erhalten, auch wenn der Selektor neue
 * Objekte baut.
 */
export function useSpielAuswahl<T>(
  selektor: (z: SpielZustand) => T,
  gleich: (a: T, b: T) => boolean = Object.is,
  store: SpielStore = spielStore,
): T {
  const cache = useRef<{ zustand: SpielZustand; selektor: typeof selektor; wert: T } | null>(null);
  const lies = () => {
    const zustand = store.get();
    const alt = cache.current;
    if (alt && alt.zustand === zustand && alt.selektor === selektor) return alt.wert;
    const neu = selektor(zustand);
    const wert = alt && gleich(alt.wert, neu) ? alt.wert : neu;
    cache.current = { zustand, selektor, wert };
    return wert;
  };
  return useSyncExternalStore(store.subscribe, lies, lies);
}

/** Liefert eine Funktion, die einen Spielerbefehl anwendet. Ungültige Befehle ergeben `{ ok: false, fehler }`. */
export function useBefehl(store: SpielStore = spielStore): (daten: BefehlDaten) => BefehlErgebnis {
  return useCallback(
    (daten) => {
      try {
        const fehler = store.fuehreAus(daten);
        return fehler ? { ok: false, fehler } : { ok: true };
      } catch (e) {
        if (e instanceof BefehlFehler) return { ok: false, fehler: e.fehler };
        throw e;
      }
    },
    [store],
  );
}
