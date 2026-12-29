/**
 * Store-Hooks (ZQ T6): Seiten lesen nur, was sie brauchen (`useSpielAuswahl`) und senden Befehle als Wert
 * (`useBefehl`, Fehler kommen als Ergebnis zurück statt als Exception).
 */
import {
  type BefehlDaten,
  BefehlFehler,
  type BefehlTyp,
  type Fehler,
  letzterRueckgaengigBefehl,
  type Vorschau,
} from '@immo/sim-core';
import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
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

export interface RueckgaengigZustand {
  moeglich: boolean;
  /** Typ des Befehls, der zurückgenommen würde. */
  letzter?: BefehlTyp;
  /** Stelle dieses Befehls im Log: wächst mit jeder neuen Handlung, nicht beim Lesen einer Nachricht. Schlüssel für Hinweise. */
  befehlNr: number;
  ausfuehren: () => void;
}

/** Undo im laufenden Monat (02 §1.10): nur möglich, solange der letzte Befehl keine Barriere ist. */
export function useRueckgaengig(store: SpielStore = spielStore): RueckgaengigZustand {
  const info = useSpielAuswahl(
    (z) => {
      const b = z.stand ? letzterRueckgaengigBefehl(z.monatsanfang, z.stand) : null;
      const log = z.stand?.befehlslog ?? [];
      return { letzter: b?.typ, befehlNr: b ? log.lastIndexOf(b) + 1 : log.length };
    },
    (a, b) => a.letzter === b.letzter && a.befehlNr === b.befehlNr,
    store,
  );
  const ausfuehren = useCallback(() => {
    store.rueckgaengig();
  }, [store]);
  return {
    moeglich: info.letzter !== undefined,
    ...(info.letzter ? { letzter: info.letzter } : {}),
    befehlNr: info.befehlNr,
    ausfuehren,
  };
}

/**
 * Folgen eines Befehls vor dem Anwenden (O-04). Rechnet neu, wenn sich der Spielstand oder der Befehl ändert;
 * `null` ohne Spiel oder ohne Befehl.
 */
export function useVorschau(daten: BefehlDaten | null, store: SpielStore = spielStore): Vorschau | null {
  const stand = useSpielAuswahl((z) => z.stand, Object.is, store);
  const schluessel = daten ? JSON.stringify(daten) : null;
  return useMemo(() => (stand && daten ? store.vorschau(daten) : null), [stand, schluessel, store]);
}
