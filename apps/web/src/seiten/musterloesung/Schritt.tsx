import type { Kennzahl } from '@immo/sim-core';
import { musterKennzahl } from '../../lernpfad/musterKennzahl.ts';
import type { SchrittAnsicht } from './ansicht.ts';

/** Ein Schritt der Musterlösung: je nach Fading vorgerechnet, verkürzt oder als eingeklappte Merkzeile. Jede Zahl öffnet die Erklär-Karte. */
export function Schritt({
  nr,
  kapitel,
  a,
  onZahl,
}: {
  nr: number;
  kapitel: string;
  a: SchrittAnsicht;
  onZahl: (k: Kennzahl) => void;
}) {
  const s = a.schritt;
  const zahlen =
    a.zahlen.length > 0 ? (
      <dl className="mt-2 mb-0 grid gap-x-6 gap-y-1 sm:grid-cols-2">
        {a.zahlen.map((z) => (
          <div key={z.schluessel} className="border-t border-border-decor pt-1">
            <dt className="text-sm text-muted">{z.titel}</dt>
            <dd className="m-0">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${z.titel}: ${z.text}. Wie wurde das berechnet?`}
                onClick={() => onZahl(musterKennzahl(kapitel, s, z.index, z.wert))}
                className="tabular -ml-2 inline-flex min-h-11 min-w-11 items-center rounded-bedien px-2 text-left font-display text-xl font-semibold text-primary underline hover:no-underline"
              >
                {z.text}
              </button>
            </dd>
          </div>
        ))}
      </dl>
    ) : null;

  return (
    <li className="border-b border-border-decor py-4">
      {a.fading === 'aus' ? (
        <details>
          <summary className="cursor-pointer">
            <span className="font-medium">
              Schritt {nr}: {s.titel}
            </span>{' '}
            <span className="text-muted">Das kennst du schon. Zum Nachlesen aufklappen.</span>
          </summary>
          <p className="mt-2 mb-0 max-w-prose">{s.text}</p>
          {zahlen}
        </details>
      ) : (
        <>
          <h2 className="m-0 text-lg">
            Schritt {nr}: {s.titel}
          </h2>
          <p className="mt-1 mb-0 max-w-prose">{a.text}</p>
          {zahlen}
        </>
      )}
    </li>
  );
}
