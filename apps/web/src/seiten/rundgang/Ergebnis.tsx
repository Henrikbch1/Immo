import type { AngebotSicht, RundgangSicht } from '@immo/sim-core';
import { ergebnisZeilen, mitArbeiten } from './ansicht.ts';

/** Was deine Anstriche bedeuten: je Zeile der Akte der Stand in Worten und die Kostenspanne (geschätzt). */
export function Ergebnis({
  r,
  art,
  wissen,
  preisCent,
}: {
  r: RundgangSicht;
  art: AngebotSicht['objektart'];
  wissen: AngebotSicht['wissen'];
  /** Mit Preis steht darunter, was Kauf und Arbeiten zusammen kosten können. */
  preisCent?: number;
}) {
  const zusammen = preisCent === undefined ? null : mitArbeiten(r, preisCent, wissen);
  return (
    <>
      <dl className="m-0 max-w-prose border-t border-border-decor">
        {ergebnisZeilen(r, art, wissen).map((z) => (
          <div
            key={z.merkmal}
            data-merkmal={z.merkmal}
            className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-border-decor py-2"
          >
            <dt className="font-medium">
              {z.name}
              <span className="block text-sm font-normal text-muted">{z.stand}</span>
            </dt>
            <dd className="tabular m-0 font-medium">{z.kosten ?? 'keine Schätzung'}</dd>
          </div>
        ))}
        {zusammen ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 font-semibold">
            <dt>Angebotspreis und mögliche Kosten zusammen</dt>
            <dd className="tabular m-0">{zusammen}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        Geschätzt aus Fläche und üblichen Kosten. „Nichts aufgefallen“ heißt nicht, dass alles in Ordnung ist:
        Sicherheit gibt nur ein Gutachter.
      </p>
    </>
  );
}
