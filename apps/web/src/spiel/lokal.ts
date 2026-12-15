/**
 * Kleiner Speicher im Gerät (localStorage) mit React-Anbindung (Z20): für Daten, mit denen das Spiel nicht rechnet,
 * etwa Lektionsfortschritt und Mentor-Verlauf. Ohne Speicher (privater Modus) gilt der Stand nur für die Sitzung;
 * ein beschädigter Eintrag fällt auf den leeren Stand zurück.
 */
import { useSyncExternalStore } from 'react';

export interface LokalerSpeicher<T> {
  lese: () => T;
  schreibe: (wert: T) => void;
  aendere: (f: (alt: T) => T) => void;
  use: () => T;
  vergiss: () => void;
}

export function lokalerSpeicher<T extends object>(schluessel: string, leer: T): LokalerSpeicher<T> {
  const hoerer = new Set<() => void>();
  let zwischen: { roh: string | null; wert: T } = { roh: null, wert: leer };
  const lese = (): T => {
    let roh: string | null;
    try {
      roh = localStorage.getItem(schluessel);
    } catch {
      return zwischen.wert;
    }
    if (roh === zwischen.roh) return zwischen.wert;
    let wert = leer;
    try {
      if (roh) wert = { ...leer, ...(JSON.parse(roh) as Partial<T>) };
    } catch {
      // beschädigt: leerer Stand
    }
    zwischen = { roh, wert };
    return wert;
  };
  const schreibe = (wert: T) => {
    const roh = JSON.stringify(wert);
    zwischen = { roh, wert };
    try {
      localStorage.setItem(schluessel, roh);
    } catch {
      // kein Speicher: nur Sitzung
    }
    for (const h of hoerer) h();
  };
  return {
    lese,
    schreibe,
    aendere: (f) => schreibe(f(lese())),
    use: () =>
      useSyncExternalStore(
        (h) => {
          hoerer.add(h);
          return () => hoerer.delete(h);
        },
        lese,
        () => leer,
      ),
    vergiss: () => {
      try {
        localStorage.removeItem(schluessel);
      } catch {
        // nichts
      }
      zwischen = { roh: null, wert: leer };
      for (const h of hoerer) h();
    },
  };
}
