import type { MonthIndex } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useId } from 'react';
import { Kalenderblatt } from '../komponenten/Kalenderblatt.tsx';

/** Stabile Schnittstelle der Zeitleiste; der Spielzustand wird von außen hineingereicht. */
export interface ZeitleisteProps {
  /** Aktueller Spielmonat; `null` = kein Spiel geladen. */
  monat: MonthIndex | null;
  /** Kontostand in Cent; `null` blendet den Kontostand aus. */
  kontostandCent: number | null;
  /** Anzahl offener Entscheidungen im Posteingang. */
  offeneEntscheidungen: number;
  /** Schaltet einen Monat weiter. Fehlt der Handler, ist „Weiter“ nicht bedienbar. */
  onWeiter?: () => void;
  /** Während der Monat gerechnet wird. */
  beschaeftigt?: boolean;
  /** Kleine Darstellung für die Leiste unten auf schmalen Bildschirmen. */
  kompakt?: boolean;
}

const knopf =
  'inline-flex min-h-11 items-center justify-center rounded-bedien bg-primary px-4 font-medium text-on-primary no-underline ' +
  'hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-busy:cursor-progress aria-busy:opacity-70';

/** Ohne Spiel ruhiger: Umriss statt Fläche, damit der Startknopf der Seite die eine Hauptaktion bleibt. */
const knopfNeben =
  'inline-flex min-h-11 items-center justify-center rounded-bedien border border-border-control bg-raised px-4 font-medium text-primary no-underline hover:border-primary';

/** Zeitleiste (K-02, 03 §1.4, ADR 0012): Kalenderblatt, Kontostand und „Weiter“. */
export function Zeitleiste({
  monat,
  kontostandCent,
  offeneEntscheidungen,
  onWeiter,
  beschaeftigt = false,
  kompakt = false,
}: ZeitleisteProps) {
  const offenId = useId();

  if (monat === null) {
    return (
      <div className="flex items-center gap-3">
        <Kalenderblatt monat={null} groesse={kompakt ? 'klein' : 'normal'} />
        <Link to="/" className={knopfNeben}>
          Neues Spiel
        </Link>
      </div>
    );
  }

  const bedienbar = Boolean(onWeiter) && !beschaeftigt;
  const offenText =
    offeneEntscheidungen === 1 ? '1 Entscheidung offen' : `${offeneEntscheidungen} Entscheidungen offen`;

  return (
    <div className={`flex items-center ${kompakt ? 'gap-3' : 'gap-4'}`}>
      <Kalenderblatt monat={monat} groesse={kompakt ? 'klein' : 'normal'} animiereWechsel />
      {kontostandCent === null ? null : (
        <p className="m-0 flex flex-col leading-tight">
          <span className="text-xs text-muted">Kontostand</span>
          <span
            className={`tabular font-display font-semibold ${kompakt ? 'text-lg' : 'text-xl'} ${kontostandCent < 0 ? 'text-critical' : ''}`}
          >
            {formatEuro(kontostandCent, { ganz: true })}
          </span>
        </p>
      )}
      {offeneEntscheidungen > 0 ? (
        <span
          id={offenId}
          className={`text-sm text-muted ${kompakt ? 'sr-only' : 'hidden erweitert:inline'}`}
        >
          {offenText}
        </span>
      ) : null}
      <button
        type="button"
        onClick={bedienbar ? onWeiter : undefined}
        aria-disabled={bedienbar ? undefined : true}
        aria-busy={beschaeftigt || undefined}
        aria-describedby={offeneEntscheidungen > 0 ? offenId : undefined}
        className={`${knopf} ml-auto`}
      >
        Weiter
        <span className="sr-only"> zum nächsten Monat</span>
      </button>
    </div>
  );
}
