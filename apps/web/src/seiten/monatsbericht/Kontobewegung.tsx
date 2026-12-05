import type { Monatsbericht } from '@immo/sim-core';
import { useId, useState } from 'react';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import { diagrammBeschreibung, tabellenZeilen, wasserfallZeilen } from './ansicht.ts';

const umschalter =
  'min-h-11 px-4 text-sm font-medium aria-pressed:bg-primary aria-pressed:text-on-primary hover:bg-surface aria-pressed:hover:bg-primary';

/**
 * Kontobewegung (K-13): Anfang, sechs Posten, Ende. Umschalter „Diagramm | Tabelle“ (Tastatur: Tab, Leertaste).
 * Im Profi-Modus ist die Tabelle der Standard. Die Tabelle ist immer die vollständige, textliche Fassung.
 */
export function Kontobewegung({
  bericht,
  tabelleZuerst,
  onErklaeren,
}: {
  bericht: Monatsbericht;
  tabelleZuerst: boolean;
  onErklaeren: (schluessel: string) => void;
}) {
  const [ansicht, setAnsicht] = useState<'diagramm' | 'tabelle'>(tabelleZuerst ? 'tabelle' : 'diagramm');
  const titelId = useId();
  const beschreibung = diagrammBeschreibung(bericht);
  const schluesselVon = (p: string) =>
    p === 'ANFANG'
      ? 'monatsbericht.anfang'
      : p === 'ENDE'
        ? 'monatsbericht.ende'
        : `monatsbericht.${p.toLowerCase()}`;

  return (
    <section aria-labelledby={titelId} className="mt-8">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id={titelId} className="m-0 text-xl">
          Kontobewegung
        </h2>
        <fieldset className="m-0 flex overflow-hidden rounded-bedien border border-border-control p-0">
          <legend className="sr-only">Darstellung der Kontobewegung</legend>
          <button
            type="button"
            className={umschalter}
            aria-pressed={ansicht === 'diagramm'}
            onClick={() => setAnsicht('diagramm')}
          >
            Diagramm
          </button>
          <button
            type="button"
            className={`${umschalter} border-l border-border-control`}
            aria-pressed={ansicht === 'tabelle'}
            onClick={() => setAnsicht('tabelle')}
          >
            Tabelle
          </button>
        </fieldset>
      </div>
      <p className="mt-0 mb-3 text-muted">{beschreibung}</p>
      {ansicht === 'diagramm' ? (
        <Wasserfall zeilen={wasserfallZeilen(bericht)} beschreibung={beschreibung} />
      ) : (
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Kontobewegung des Monats in Euro</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Posten
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Betrag
              </th>
            </tr>
          </thead>
          <tbody>
            {tabellenZeilen(bericht).map((z) => {
              const summe = z.posten === 'ANFANG' || z.posten === 'ENDE';
              return (
                <tr key={z.posten} className={`border-b border-border-decor ${summe ? 'font-medium' : ''}`}>
                  <th scope="row" className="py-2 pr-4 font-[inherit]">
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => onErklaeren(schluesselVon(z.posten))}
                      className="rounded-bedien text-left text-primary underline hover:no-underline"
                    >
                      {z.label}
                    </button>
                  </th>
                  <td className="tabular py-2 text-right">
                    {summe ? euro(z.wertCent) : euroMitVorzeichen(z.wertCent)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
