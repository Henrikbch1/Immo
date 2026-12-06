import { useId, useState } from 'react';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import type { AbrechnungSicht } from './ansicht.ts';

const umschalter =
  'min-h-11 px-4 text-sm font-medium aria-pressed:bg-primary aria-pressed:text-on-primary hover:bg-surface aria-pressed:hover:bg-primary';

/** Vorauszahlungen → Kosten → Saldo (K-13) mit Umschalter Diagramm und Tabelle; die Tabelle ist die volle Fassung. */
export function SaldoWasserfall({ a }: { a: AbrechnungSicht }) {
  const [ansicht, setAnsicht] = useState<'diagramm' | 'tabelle'>('diagramm');
  const titelId = useId();
  return (
    <section aria-labelledby={titelId} className="mt-6">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 id={titelId} className="m-0 text-lg">
          Vom Vorschuss zum Saldo
        </h3>
        <fieldset className="m-0 flex overflow-hidden rounded-bedien border border-border-control p-0">
          <legend className="sr-only">Darstellung des Saldos</legend>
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
      <p className="mt-0 mb-3 max-w-prose text-muted">{a.beschreibung}</p>
      {ansicht === 'diagramm' ? (
        <Wasserfall zeilen={a.wasserfall} beschreibung={a.beschreibung} />
      ) : (
        <table className="w-full max-w-lg border-collapse text-left">
          <caption className="sr-only">Vorauszahlungen, Kosten und Saldo der Abrechnung in Euro</caption>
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
            {a.wasserfall.map((z) => (
              <tr key={z.schluessel} className="border-b border-border-decor">
                <th scope="row" className="py-2 pr-4 font-[inherit]">
                  {z.label}
                </th>
                <td className="tabular py-2 text-right">
                  {z.art === 'summe' ? euro(z.wertCent, true) : euroMitVorzeichen(z.wertCent)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
