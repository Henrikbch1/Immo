import type { ParameterStatus } from '@immo/sim-core';

/**
 * Herkunftshinweis eines Werts. Sichtbar nur bei geschätzten Werten, als schlichtes Wort ohne Kürzel
 * und ohne Pille (Nutzer-Feedback 29.11.2026). Quelle und Stand stehen im Tooltip und für Screenreader.
 */
export function StatusBadge({
  status,
  quelle,
  stand,
}: {
  status: ParameterStatus;
  quelle?: string;
  stand?: string;
}) {
  if (status !== 'GESCHÄTZT') return null;
  const info = [quelle && `Quelle: ${quelle}`, stand && `Stand: ${stand}`].filter(Boolean).join(', ');
  return (
    <span title={info || undefined} className="text-sm text-muted italic">
      geschätzt
      {info ? <span className="sr-only"> ({info})</span> : null}
    </span>
  );
}
