import { gruppiereDeEingabe, normalisiereDeEingabe } from '@immo/ui';
import { type ChangeEvent, useLayoutEffect, useRef } from 'react';

/**
 * Tausenderpunkte beim Tippen, ohne dass der Cursor springt, und das Komma beim Verlassen („4.5“ → „4,5“, B-12).
 * Gemeinsam für `Zahlenfeld` und `Formularfeld`.
 */
export function useZahleneingabe(wert: string, onChange: (v: string) => void, gruppieren: boolean) {
  const ref = useRef<HTMLInputElement>(null);
  const zeichenVorCursor = useRef<number | null>(null);

  // Cursor nach dem Einfügen der Tausenderpunkte an dieselbe Ziffer zurücksetzen.
  useLayoutEffect(() => {
    const el = ref.current;
    const n = zeichenVorCursor.current;
    if (!el || n === null) return;
    zeichenVorCursor.current = null;
    let pos = 0;
    let gezaehlt = 0;
    while (pos < wert.length && gezaehlt < n) {
      if (/[\d,]/.test(wert[pos] ?? '')) gezaehlt++;
      pos++;
    }
    if (document.activeElement === el) el.setSelectionRange(pos, pos);
  }, [wert]);

  return {
    ref,
    beiAenderung: (e: ChangeEvent<HTMLInputElement>) => {
      const roh = e.target.value;
      if (!gruppieren) return onChange(roh);
      const vorCursor = roh.slice(0, e.target.selectionStart ?? roh.length);
      // Am Ende bleibt der Cursor am Ende, auch hinter einem gerade getippten Punkt.
      zeichenVorCursor.current =
        vorCursor.length === roh.length ? Number.POSITIVE_INFINITY : vorCursor.replace(/[^\d,]/g, '').length;
      // Eingefügter Text ist eine neue Eingabe, kein Weitertippen.
      const eingefuegt = (e.nativeEvent as InputEvent).inputType === 'insertFromPaste';
      onChange(gruppiereDeEingabe(roh, eingefuegt ? '' : wert));
    },
    beiVerlassen: () => {
      const fertig = normalisiereDeEingabe(wert);
      if (fertig !== wert) onChange(fertig);
    },
  };
}
