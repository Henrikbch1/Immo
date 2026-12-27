import { type AngebotSicht, pw, type RundgangSicht } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, flaeche } from '../../spiel/texte.ts';
import { ergebnisZeilen, mitArbeiten } from './ansicht.ts';

const KOSTENSATZ = [
  ['GEWERK', 'Heizung, Elektrik, Dach oder Fenster'],
  ['FEUCHTE', 'Feuchte'],
  ['SONDERUMLAGE', 'Gemeinschaftseigentum, dein Anteil'],
] as const;

/** Was deine Anstriche bedeuten: je Zeile der Akte der Stand in Worten und die Kostenspanne (geschätzt). */
export function Ergebnis({ r, sicht }: { r: RundgangSicht; sicht: AngebotSicht }) {
  const zeilen = ergebnisZeilen(r, sicht.objektart, sicht.wissen);
  // Was Kauf und Arbeiten zusammen kosten können, zählt nur, solange du noch kaufen kannst.
  const zusammen = sicht.status === 'AKTIV' ? mitArbeiten(r, sicht.preisCent, sicht.wissen) : null;
  const luecke = zeilen.some((z) => z.kosten === null);
  return (
    <>
      <dl className="m-0 max-w-prose border-t border-border-decor">
        {zeilen.map((z) => (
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
            <dt>
              Angebotspreis und diese Kosten zusammen
              {luecke ? (
                <span className="block text-sm font-normal text-muted">
                  Zeilen ohne Schätzung sind nicht enthalten.
                </span>
              ) : null}
            </dt>
            <dd className="tabular m-0">{zusammen}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        „Nichts aufgefallen“ heißt nicht, dass alles in Ordnung ist: Sicherheit gibt nur ein Gutachter.
      </p>
      <details className="mt-2 max-w-prose text-sm">
        <summary className="cursor-pointer py-3 font-medium">So entsteht die Schätzung</summary>
        <p className="mt-0 mb-2">
          Fläche laut Exposé ({flaeche(sicht.expose.flaecheM2x100)}) mal Kosten je Quadratmeter, jeweils{' '}
          {formatProzentAusBp(pw('offers.maengel.kosten.streuung'), 0)} nach unten und oben. Bei einem Hinweis
          beginnt die Spanne bei null, weil er harmlos sein kann.
        </p>
        <ul className="mt-0 mb-2 pl-5">
          {KOSTENSATZ.filter(([k]) => k !== 'SONDERUMLAGE' || sicht.objektart === 'ETW').map(([k, name]) => (
            <li key={k}>
              {name}: {euro(pw(`offers.maengel.kosten.${k}`), true)} je m²
            </li>
          ))}
        </ul>
        <p className="mt-0 mb-0 text-muted">
          Die Kosten sind geschätzt, eine Annahme des Spiels ohne Quelle.
        </p>
      </details>
    </>
  );
}
