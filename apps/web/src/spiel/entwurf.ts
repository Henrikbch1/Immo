/**
 * Eingaben, die beim Verlassen oder Neuladen der Seite bleiben (Befund U-10): je Spiel und Formular in der Browsersitzung. Das Spiel
 * rechnet nicht damit, deshalb stehen sie nicht im Spielstand. Ohne `sessionStorage` gelten sie nur, bis das Fenster neu lädt.
 */
import { useCallback, useRef, useState } from 'react';

const VORSILBE = 'immo.entwurf.';
const ohneSpeicher = new Map<string, string>();

function lies(schluessel: string): unknown {
  let roh: string | null;
  try {
    roh = sessionStorage.getItem(VORSILBE + schluessel);
  } catch {
    roh = ohneSpeicher.get(schluessel) ?? null;
  }
  try {
    return roh === null ? null : JSON.parse(roh);
  } catch {
    return null;
  }
}

function schreib(schluessel: string, wert: unknown): void {
  const roh = JSON.stringify(wert);
  try {
    sessionStorage.setItem(VORSILBE + schluessel, roh);
  } catch {
    ohneSpeicher.set(schluessel, roh);
  }
}

/** Übernimmt nur Felder, die es im Formular gibt und die denselben Typ haben. */
export function mitEntwurf<T extends object>(start: T, roh: unknown): T {
  if (roh === null || typeof roh !== 'object') return start;
  const quelle = roh as Record<string, unknown>;
  const neu = { ...start } as Record<string, unknown>;
  for (const [k, v] of Object.entries(start)) {
    const w = quelle[k];
    const gleich = Array.isArray(v)
      ? Array.isArray(w) && w.every((x) => typeof x === 'string')
      : typeof w === typeof v && !Array.isArray(w);
    if (gleich) neu[k] = w;
  }
  return neu as T;
}

export function useEntwurf<T extends object>(
  schluessel: string,
  start: () => T,
): [T, (teil: Partial<T>) => void] {
  const [wert, setWert] = useState<T>(() => mitEntwurf(start(), lies(schluessel)));
  const aktuell = useRef(wert);
  const aendere = useCallback(
    (teil: Partial<T>) => {
      aktuell.current = { ...aktuell.current, ...teil };
      schreib(schluessel, aktuell.current);
      setWert(aktuell.current);
    },
    [schluessel],
  );
  return [wert, aendere];
}
