import type { ParameterStatus } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { istVereinfacht, type KennzahlGruppe, vereinfachtText } from '../lernpfad/modellStufe.ts';
import { useModellStufe } from '../lernpfad/useModellStufe.ts';
import { textLink } from './knopf.ts';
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
  gruppe,
}: {
  titel: string;
  wert: string;
  status: ParameterStatus;
  quelle?: string;
  zusatz?: ReactNode;
  onErklaeren?: () => void;
  /** Gruppe der Modell-Progression (Z18): im Lernpfad steht bei noch nicht erklärten Gruppen „geschätzt“ mit Hinweis. */
  gruppe?: KennzahlGruppe;
}) {
  const stufe = useModellStufe();
  const vereinfacht = gruppe !== undefined && istVereinfacht(stufe, gruppe);
  const hinweis = vereinfacht ? vereinfachtText(gruppe) : null;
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
          <StatusBadge status={vereinfacht ? 'GESCHÄTZT' : status} {...(quelle ? { quelle } : {})} />
          {zusatz}
        </span>
        {hinweis ? (
          <span className="block text-sm text-muted">
            {hinweis.text}.{' '}
            <Link to="/lernpfad/$kapitel" params={{ kapitel: hinweis.kapitel }} className={textLink}>
              Zum Kapitel {hinweis.kapitel}
            </Link>
          </span>
        ) : null}
      </dd>
    </div>
  );
}
