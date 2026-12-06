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
      className="fixed top-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)] left-1/2 z-40 flex w-[min(92vw,28rem)] -translate-x-1/2 items-center gap-2 border-l-3 border-primary bg-raised py-2 pr-1 pl-3 text-sm text-fg shadow-schwebend mittel:top-auto mittel:bottom-6"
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
