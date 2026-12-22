import type { Klumpen as KlumpenTyp } from '@immo/sim-core';
import { useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { formatWert } from '../../texte/kennzahlen.ts';
import { bankName } from '../finanzierung/ansicht.ts';
import { BewertungsZelle } from './BewertungsZelle.tsx';
import { BEWERTUNG_TEXT, KLUMPEN_TITEL, OHNE_URTEIL } from './texte.ts';

/** Konzentration des Bestands (Risiko-Linse): größte Region, größte Bank und Zinsbindungen, die bald enden. */
export function Klumpen({
  klumpen,
  regionName,
}: {
  klumpen: readonly KlumpenTyp[];
  regionName: (id: string) => string;
}) {
  const [start, setStart] = useState<string | null>(null);
  const kennzahlen = Object.fromEntries(klumpen.map((k) => [k.kennzahl.schluessel, k.kennzahl]));
  return (
    <section aria-labelledby="klumpen-titel" className="mb-8">
      <h2 id="klumpen-titel" className="mt-0 mb-2 text-xl">
        Klumpen im Bestand
      </h2>
      <ul className="m-0 grid list-none gap-x-6 gap-y-3 p-0 erweitert:grid-cols-3">
        {klumpen.map((k) => (
          <li key={k.art} className="border-t border-border-decor pt-3">
            <p className="m-0 text-sm font-medium text-muted">{KLUMPEN_TITEL[k.art]}</p>
            <p className="tabular my-1 font-display text-2xl font-semibold">
              {k.bewertung.code === 'klumpen.keineSchulden'
                ? 'Keine Schulden'
                : formatWert(k.kennzahl.wert, k.kennzahl.einheit)}
            </p>
            {k.gruppe ? (
              <p className="m-0 text-sm">{k.art === 'REGION' ? regionName(k.gruppe) : bankName(k.gruppe)}</p>
            ) : null}
            <div className="my-2">
              {OHNE_URTEIL.has(k.bewertung.code) ? (
                <p className="m-0 text-sm">{BEWERTUNG_TEXT[k.bewertung.code]}</p>
              ) : (
                <BewertungsZelle b={k.bewertung} />
              )}
            </div>
            {k.bewertung.code === 'klumpen.keineSchulden' ? null : (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setStart(k.kennzahl.schluessel)}
                className="min-h-6 text-sm text-primary underline hover:no-underline"
              >
                Wie wurde das berechnet?
              </button>
            )}
          </li>
        ))}
      </ul>
      <ErklaerKarte kennzahlen={kennzahlen} start={start} onClose={() => setStart(null)} />
    </section>
  );
}
