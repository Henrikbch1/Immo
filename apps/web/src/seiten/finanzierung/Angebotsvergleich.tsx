import { Award } from 'lucide-react';
import { useState } from 'react';
import type { EntscheidungAnsicht } from './entscheidungAnsicht.ts';

/** Angebotsvergleich (K-28): Zeilen je Merkmal, der günstigste Wert mit Icon und Text, optional nur Unterschiede. */
export function Angebotsvergleich({
  vergleich,
}: {
  vergleich: NonNullable<EntscheidungAnsicht['vergleich']>;
}) {
  const [nurUnterschiede, setNurUnterschiede] = useState(false);
  const einzeln = vergleich.spalten.length < 2;
  const zeilen =
    nurUnterschiede && !einzeln ? vergleich.zeilen.filter((z) => z.unterschiedlich) : vergleich.zeilen;
  return (
    <section aria-labelledby="vergleich-titel" className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="vergleich-titel" className="m-0 text-xl">
          Angebotsvergleich
        </h2>
        {einzeln ? null : (
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={nurUnterschiede}
              onChange={(e) => setNurUnterschiede(e.target.checked)}
              className="size-5"
            />
            Nur Unterschiede
          </label>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full border-collapse text-left">
          <caption className="sr-only">Angebote der Banken im Vergleich</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Merkmal
              </th>
              {vergleich.spalten.map((n) => (
                <th key={n} scope="col" className="py-2 pr-4 font-medium">
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => (
              <tr key={z.merkmal} className="border-b border-border-decor">
                <th scope="row" className="py-2 pr-4 align-top font-medium">
                  {z.merkmal}
                </th>
                {z.werte.map((w, i) => (
                  <td key={vergleich.spalten[i]} className="tabular py-2 pr-4 align-top">
                    {w}
                    {z.besteSpalte === i ? (
                      <span className="ml-2 inline-flex items-center gap-1 text-sm font-medium text-primary">
                        <Award aria-hidden size={16} strokeWidth={1.75} />
                        günstigster Wert
                      </span>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {einzeln ? (
        <p className="mt-2 mb-0 text-sm font-medium">
          Erst ein Angebot liegt vor. Vergleichen kannst du, sobald weitere Banken geantwortet haben.
        </p>
      ) : null}
      <p className="mt-2 mb-0 text-sm text-muted">
        Der Effektivzins ist eine Näherung ohne Gebühren und Disagio. Für den Vergleich der Angebote reicht
        sie.
      </p>
    </section>
  );
}
