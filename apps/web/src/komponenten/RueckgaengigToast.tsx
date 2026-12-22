import { Undo2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface RueckgaengigToastProps {
  /** Was gerade geschehen ist, z. B. „Angebot gemerkt“. */
  text: string;
  onRueckgaengig: () => void;
  onSchliessen: () => void;
  /** Mindestens 8 Sekunden (03 O-07); pausiert, solange Zeiger oder Fokus im Hinweis liegen. */
  dauerMs?: number;
}

export const TOAST_MINDESTDAUER_MS = 8000;

/**
 * Bestätigung nach einem umkehrbaren Befehl mit „Rückgängig“ (03 §3.4, O-07). Wird angesagt (`role="status"`),
 * läuft nicht ab, solange du ihn liest (Zeiger oder Tastaturfokus), und schließt mit Escape.
 */
export function RueckgaengigToast({
  text,
  onRueckgaengig,
  onSchliessen,
  dauerMs = TOAST_MINDESTDAUER_MS,
}: RueckgaengigToastProps) {
  const [pausiert, setPausiert] = useState(false);
  const schliessen = useRef(onSchliessen);
  schliessen.current = onSchliessen;

  // `text` als Schlüssel: ein neuer Hinweis startet die Zeit neu.
  useEffect(() => {
    if (pausiert) return;
    const t = setTimeout(() => schliessen.current(), Math.max(dauerMs, TOAST_MINDESTDAUER_MS));
    return () => clearTimeout(t);
  }, [pausiert, dauerMs, text]);

  return (
    <div
      role="status"
      onMouseEnter={() => setPausiert(true)}
      onMouseLeave={() => setPausiert(false)}
      onFocus={() => setPausiert(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPausiert(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onSchliessen();
      }}
      // Handy: eine Zeile direkt über der Leiste unten (104 px), an der Stelle der Meldung nach „Weiter“ (U-03, U-08).
      className="fixed inset-x-0 bottom-[calc(104px+env(safe-area-inset-bottom))] z-30 flex items-center gap-2 border-t border-l-3 border-t-border-decor border-l-primary bg-raised pr-1 pl-3 text-sm text-fg mittel:inset-x-auto mittel:bottom-6 mittel:left-1/2 mittel:z-40 mittel:w-[28rem] mittel:-translate-x-1/2 mittel:border-t-0 mittel:py-2 mittel:shadow-schwebend"
    >
      <p className="m-0 flex-1 py-0.5">{text}</p>
      <button
        type="button"
        onClick={onRueckgaengig}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-bedien px-3 font-medium text-primary underline hover:no-underline"
      >
        <Undo2 aria-hidden size={16} strokeWidth={1.75} />
        Rückgängig
      </button>
      <button
        type="button"
        onClick={onSchliessen}
        className="flex size-11 shrink-0 items-center justify-center rounded-bedien text-muted hover:text-fg"
      >
        <X aria-hidden size={16} />
        <span className="sr-only">Hinweis schließen</span>
      </button>
    </div>
  );
}
