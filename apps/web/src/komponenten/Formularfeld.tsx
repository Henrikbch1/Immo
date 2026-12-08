import { gruppiereDeEingabe } from '@immo/ui';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';

/**
 * Dünner Baustein für Formulare mit TanStack Form (Z7 T7, ADR 0013 Stufe 2): Beschriftung, Eingabe, Einheit,
 * Hinweis und Fehlermeldung. Die Meldung hängt per `aria-describedby` am Feld und wird angesagt (`role="alert"`).
 * Den Fokus auf das erste fehlerhafte Feld setzt `fokusErstesFehlerfeld` nach einem Absendeversuch.
 */
export function Formularfeld({
  label,
  wert,
  onChange,
  onBlur,
  fehler,
  einheit,
  hinweis,
  name,
  inputMode = 'decimal',
  gruppieren = einheit?.startsWith('€') ?? false,
}: {
  label: string;
  wert: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  /** Meldung am Feld; leer, wenn das Feld in Ordnung ist. */
  fehler?: string | undefined;
  einheit?: string;
  hinweis?: ReactNode;
  name?: string;
  inputMode?: 'decimal' | 'numeric' | 'text';
  /** Tausenderpunkte beim Tippen setzen („250000“ → „250.000“). Standard bei Euro-Feldern. */
  gruppieren?: boolean;
}) {
  const id = useId();
  const feld = useRef<HTMLInputElement>(null);
  const ziffernVorCursor = useRef<number | null>(null);
  // Cursor nach dem Einfügen der Tausenderpunkte an dieselbe Ziffer zurücksetzen (wie im Zahlenfeld).
  useLayoutEffect(() => {
    const el = feld.current;
    const n = ziffernVorCursor.current;
    if (!el || n === null) return;
    ziffernVorCursor.current = null;
    let pos = 0;
    let gezaehlt = 0;
    while (pos < wert.length && gezaehlt < n) {
      if (/[\d,]/.test(wert[pos] ?? '')) gezaehlt++;
      pos++;
    }
    if (document.activeElement === el) el.setSelectionRange(pos, pos);
  }, [wert]);
  const fehlerId = `${id}-fehler`;
  const hinweisId = `${id}-hinweis`;
  const beschreibt = [fehler ? fehlerId : null, hinweis ? hinweisId : null].filter(Boolean).join(' ');
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div
        className={`mt-1 flex items-center rounded-bedien border bg-raised focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] ${fehler ? 'border-critical' : 'border-border-control'}`}
      >
        <input
          id={id}
          {...(name ? { name } : {})}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          ref={feld}
          value={wert}
          onChange={(e) => {
            const roh = e.target.value;
            if (!gruppieren) {
              onChange(roh);
              return;
            }
            const vorCursor = roh.slice(0, e.target.selectionStart ?? roh.length);
            ziffernVorCursor.current = vorCursor.replace(/[^\d,]/g, '').length;
            onChange(gruppiereDeEingabe(roh));
          }}
          {...(onBlur ? { onBlur } : {})}
          aria-invalid={fehler ? true : undefined}
          aria-describedby={beschreibt || undefined}
          className="tabular fokus-am-rahmen min-h-11 w-full min-w-0 bg-transparent px-3 text-right outline-none"
        />
        {einheit ? <span className="whitespace-nowrap pr-3 text-muted">{einheit}</span> : null}
      </div>
      {hinweis ? (
        <p id={hinweisId} className="mt-1 mb-0 text-sm text-muted">
          {hinweis}
        </p>
      ) : null}
      {fehler ? (
        <p id={fehlerId} role="alert" className="mt-1 mb-0 text-sm font-medium text-critical">
          {fehler}
        </p>
      ) : null}
    </div>
  );
}

/** Setzt den Fokus auf das erste Feld mit `aria-invalid` im Formular (nach einem Absendeversuch). */
export function fokusErstesFehlerfeld(formular: HTMLElement | null): boolean {
  const feld = formular?.querySelector<HTMLElement>('[aria-invalid="true"]');
  feld?.focus();
  return Boolean(feld);
}
