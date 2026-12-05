import type { Spielstand } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { useMemo } from 'react';
import { textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { euro, monatLang } from '../../spiel/texte.ts';
import { kreditAnsicht } from './ansicht.ts';

/** S-28 Kredite (Übersicht): Tabelle mit Summenzeile und Zinsbindungs-Kalender. Anschlussfinanzierung folgt ab Z15. */
export function Kredite({ stand }: { stand: Spielstand }) {
  const k = useMemo(() => kreditAnsicht(stand), [stand]);
  if (k.darlehen.length === 0) {
    return (
      <div className="rounded-blatt border border-dashed border-border-control p-6">
        <p className="m-0 text-lg font-medium">Noch kein Darlehen</p>
        <p className="mt-1 mb-0 text-muted">
          Sobald eine Bank ausgezahlt hat, steht das Darlehen hier mit Zins, Rate und Restschuld.
        </p>
      </div>
    );
  }
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left">
          <caption className="sr-only">
            Deine Darlehen mit Restschuld, Zins, Rate und Ende der Zinsbindung
          </caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Darlehen
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Objekt
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Ursprung
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Restschuld
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Sollzins
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Rate im Monat
              </th>
              <th scope="col" className="py-2 font-medium">
                Zinsbindung bis
              </th>
            </tr>
          </thead>
          <tbody>
            {k.darlehen.map((d) => (
              <tr key={d.id} className="border-b border-border-decor">
                <th scope="row" className="py-2 pr-4 font-[inherit]">
                  {d.id}
                </th>
                <td className="py-2 pr-4">
                  <ObjektLink objektId={d.objektId} reiter="finanzierung" className={textLink}>
                    Objekt {d.objektId}
                  </ObjektLink>
                </td>
                <td className="tabular py-2 pr-4 text-right">{euro(d.ursprungCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{euro(d.restschuldCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{formatProzentAusBp(d.sollzinsBp)}</td>
                <td className="tabular py-2 pr-4 text-right">{euro(d.rateCent, true)}</td>
                <td className="py-2">{monatLang(d.bindungEnde)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-medium">
              <th scope="row" colSpan={2} className="py-2 pr-4 text-left font-[inherit]">
                Summe
              </th>
              <td className="tabular py-2 pr-4 text-right">{euro(k.summe.ursprungCent, true)}</td>
              <td className="tabular py-2 pr-4 text-right">{euro(k.summe.restschuldCent, true)}</td>
              <td />
              <td className="tabular py-2 pr-4 text-right">{euro(k.summe.rateCent, true)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <section aria-labelledby="bindung-titel" className="mt-8">
        <h3 id="bindung-titel" className="mt-0 mb-2 text-lg">
          Wann die Zinsbindung endet
        </h3>
        <ul className="m-0 list-none p-0">
          {k.bindungskalender.map((j) => (
            <li key={j.jahr} className="border-b border-border-decor py-1.5">
              {j.anzahl === 1 ? `1 Darlehen endet ${j.jahr}` : `${j.anzahl} Darlehen enden ${j.jahr}`} (
              {j.ids.join(', ')})
            </li>
          ))}
        </ul>
        <p className="mt-3 mb-0 text-sm text-muted">
          Sondertilgung und Anschlussfinanzierung kommen ab Sprint Z15.
        </p>
      </section>
    </div>
  );
}
