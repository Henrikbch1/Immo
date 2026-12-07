import { useId, useState } from 'react';
import type { WasserfallEingabe } from '../../komponenten/diagramme/skalen.ts';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import { WASSERFALL_HINWEIS } from './texte.ts';

const umschalter =
  'min-h-11 px-4 text-sm font-medium aria-pressed:bg-primary aria-pressed:text-on-primary hover:bg-surface aria-pressed:hover:bg-primary';

/** Vermögens-Wasserfall des Jahres mit Umschalter Diagramm und Tabelle; die Tabelle nennt zu jedem Posten, was darin steckt. */
export function VermoegensWasserfall({
  zeilen,
  beschreibung,
  titel,
  stufe = 3,
}: {
  zeilen: WasserfallEingabe[];
  beschreibung: string;
  titel: string;
  stufe?: 2 | 3;
}) {
  const [ansicht, setAnsicht] = useState<'diagramm' | 'tabelle'>('diagramm');
  const titelId = useId();
  const H = stufe === 2 ? 'h2' : 'h3';
  return (
    <section aria-labelledby={titelId}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <H id={titelId} className="m-0 text-xl">
          {titel}
        </H>
        <fieldset className="m-0 flex overflow-hidden rounded-bedien border border-border-control p-0">
          <legend className="sr-only">Darstellung des Vermögens</legend>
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
      <p className="mt-0 mb-3 max-w-prose text-muted">{beschreibung}</p>
      {ansicht === 'diagramm' ? (
        <Wasserfall zeilen={zeilen} beschreibung={beschreibung} />
      ) : (
        <table className="w-full max-w-2xl border-collapse text-left">
          <caption className="sr-only">Vermögen vom Jahresanfang zum Jahresende in Euro</caption>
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
            {zeilen.map((z) => (
              <tr key={z.schluessel} className="border-b border-border-decor">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  <span className={z.art === 'summe' ? 'font-semibold' : 'font-medium'}>{z.label}</span>
                  <span className="block text-sm text-muted">
                    {WASSERFALL_HINWEIS[z.schluessel as keyof typeof WASSERFALL_HINWEIS]}
                  </span>
                </th>
                <td
                  className={`tabular py-2 text-right align-top ${z.art === 'summe' ? 'font-semibold' : ''}`}
                >
                  {z.art === 'summe' ? euro(z.wertCent, true) : euroMitVorzeichen(z.wertCent, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
