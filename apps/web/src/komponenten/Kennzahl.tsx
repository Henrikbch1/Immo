import type { ParameterStatus } from '@immo/sim-core';
import type { ReactNode } from 'react';
import { StatusBadge } from './StatusBadge.tsx';

/**
 * Kennzahl (K-04, ADR 0012) als ruhige Kontoauszug-Kachel: Haarlinie oben, Beschriftung, Betrag in
 * Fira Sans Condensed mit gleich breiten Ziffern, darunter Status und Zusatz. Kein Kasten, kein Schatten. Mit `onErklaeren` ist der Wert ein Knopf,
 * der die Erklär-Karte öffnet (Klick, Tap, Enter, Leertaste).
 */
export function Kennzahl({
  titel,
  wert,
  status,
  quelle,
  zusatz,
  onErklaeren,
}: {
  titel: string;
  wert: string;
  status: ParameterStatus;
  quelle?: string;
  zusatz?: ReactNode;
  onErklaeren?: () => void;
}) {
  return (
    <div className="border-t border-border-decor pt-3 pb-1">
      <dt className="text-sm font-medium text-muted">{titel}</dt>
      <dd className="m-0">
        {onErklaeren ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`${titel}: ${wert}. Wie wurde das berechnet?`}
            onClick={onErklaeren}
            className="group block w-full rounded-bedien text-left"
          >
            <span className="tabular block font-display text-2xl font-semibold">{wert}</span>
            <span className="block text-sm text-primary underline group-hover:no-underline">
              Wie wurde das berechnet?
            </span>
          </button>
        ) : (
          <span className="tabular block font-display text-2xl font-semibold">{wert}</span>
        )}
        <span className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge status={status} {...(quelle ? { quelle } : {})} />
          {zusatz}
        </span>
      </dd>
    </div>
  );
}
