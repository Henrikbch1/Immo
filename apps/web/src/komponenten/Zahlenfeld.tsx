import { parseDeZahl } from '@immo/ui';
import { type ReactNode, useId } from 'react';
import { useZahleneingabe } from './zahleneingabe.ts';

/** Zahlenfeld (K-03, Entwurf): deutsche Eingabe, Einheit, Prüfung mit Fehlermeldung am Feld. */
export function Zahlenfeld({
  label,
  wert,
  onChange,
  einheit,
  min,
  max,
  ganzzahl = false,
  jahreszahl = false,
  hinweis,
  startfokus = false,
}: {
  label: string;
  wert: string;
  onChange: (v: string) => void;
  einheit: string;
  min: number;
  max: number;
  ganzzahl?: boolean;
  /** Jahreszahl: keine Tausenderpunkte („2032“ statt „2.032“). */
  jahreszahl?: boolean;
  hinweis?: ReactNode;
  /** Das Feld bekommt beim Öffnen eines Dialogs den Fokus (`data-startfokus`). */
  startfokus?: boolean;
}) {
  const id = useId();
  const eingabe = useZahleneingabe(wert, onChange, !jahreszahl);

  const grenze = (n: number) => (jahreszahl ? String(n) : n.toLocaleString('de-DE'));
  const zahl = parseDeZahl(wert);
  const fehler =
    zahl === null && wert.trim() === ''
      ? null
      : zahl === null
        ? 'Bitte eine Zahl eingeben, z. B. 300.000 oder 4,5.'
        : zahl < min || zahl > max
          ? `Bitte einen Wert zwischen ${grenze(min)} und ${grenze(max)} eingeben.`
          : ganzzahl && !Number.isInteger(zahl)
            ? 'Bitte eine ganze Zahl eingeben.'
            : null;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="mt-1 flex items-center rounded-bedien border border-border-control bg-raised focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          ref={eingabe.ref}
          data-startfokus={startfokus ? '' : undefined}
          value={wert}
          onChange={jahreszahl ? (e) => onChange(e.target.value.replace(/\D/g, '')) : eingabe.beiAenderung}
          onBlur={eingabe.beiVerlassen}
          aria-invalid={fehler ? true : undefined}
          aria-describedby={`${id}-info`}
          className="tabular min-h-11 w-full min-w-0 rounded-bedien bg-transparent px-3 text-right text-fg outline-none fokus-am-rahmen"
        />
        <span className="pr-3 text-muted">{einheit}</span>
      </div>
      <div id={`${id}-info`} className="mt-1 min-h-5 text-sm">
        {fehler ? (
          <span className="text-critical">✕ {fehler}</span>
        ) : (
          <span className="text-muted">{hinweis}</span>
        )}
      </div>
    </div>
  );
}

/** Wert eines Zahlenfelds, wenn gültig; sonst null. */
export function gueltig(wert: string, min: number, max: number, ganzzahl = false): number | null {
  const z = parseDeZahl(wert);
  if (z === null || z < min || z > max || (ganzzahl && !Number.isInteger(z))) return null;
  return z;
}
