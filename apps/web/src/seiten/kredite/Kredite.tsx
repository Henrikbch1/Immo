import type { Spielstand } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { objektName } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { kreditUebersicht } from './ansicht.ts';
import { BindungsKalender } from './BindungsKalender.tsx';

/** S-28 Kredite (Übersicht): Tabelle mit Sondertilgungsrecht und Summenzeile, Bindungskalender, Weg ins Detail. */
export function Kredite({ stand }: { stand: Spielstand }) {
  const k = useMemo(() => kreditUebersicht(stand), [stand]);
  if (k.zeilen.length === 0) {
    return (
      <div className="rounded-blatt border border-dashed border-border-control p-6">
        <p className="m-0 text-lg font-medium">Noch kein Darlehen</p>
        <p className="mt-1 mb-0 text-muted">
          Kredite entstehen über Finanzierungsanfragen. Sobald eine Bank ausgezahlt hat, steht das Darlehen
          hier mit <Begriff id="zins">Zins</Begriff>, <Begriff id="annuitaet">Rate</Begriff>,{' '}
          <Begriff id="restschuld">Restschuld</Begriff> und Sondertilgungsrecht.
        </p>
        <Link
          to="/spiel/$spielId/finanzen/anfrage"
          params={{ spielId: SPIEL_ID }}
          className={`${textLinkZiel} mt-2`}
        >
          Finanzierung anfragen
        </Link>
      </div>
    );
  }
  return (
    <div>
      <p className="mt-0 mb-2 text-sm text-muted sm:hidden">Die Tabelle lässt sich seitlich wischen.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] border-collapse text-left">
          <caption className="sr-only">
            Deine Darlehen mit Restschuld, Zins, Rate, freier Sondertilgung und Ende der Zinsbindung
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
                Restschuld
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Sollzins
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Rate im Monat
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Sondertilgung frei
              </th>
              <th scope="col" className="py-2 font-medium">
                Zinsbindung bis
              </th>
            </tr>
          </thead>
          <tbody>
            {k.zeilen.map((z) => (
              <tr key={z.id} className="border-b border-border-decor">
                <th scope="row" className="py-2 pr-4 font-[inherit]">
                  <Link
                    to="/spiel/$spielId/finanzen/kredit/$darlehenId"
                    params={{ spielId: SPIEL_ID, darlehenId: z.id } as never}
                    className={textLinkZiel}
                  >
                    Darlehen {z.id}
                  </Link>
                </th>
                <td className="py-2 pr-4">
                  <ObjektLink objektId={z.objektId} reiter="finanzierung" className={textLinkZiel}>
                    {objektName(stand, z.objektId)}
                  </ObjektLink>
                </td>
                <td className="tabular py-2 pr-4 text-right">{euro(z.restschuldCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{formatProzentAusBp(z.sollzinsBp)}</td>
                <td className="tabular py-2 pr-4 text-right">{euro(z.rateCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{euro(z.stFreiCent, true)}</td>
                <td className="py-2">{monatLang(z.bindungEnde)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-medium">
              <th scope="row" colSpan={2} className="py-2 pr-4 text-left font-[inherit]">
                Summe
              </th>
              <td className="tabular py-2 pr-4 text-right">{euro(k.summe.restschuldCent, true)}</td>
              <td />
              <td className="tabular py-2 pr-4 text-right">{euro(k.summe.rateCent, true)}</td>
              <td className="tabular py-2 pr-4 text-right">{euro(k.summe.stFreiCent, true)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <BindungsKalender k={k} horizontMonate={36} />
      <p className="mt-4 mb-0 text-sm text-muted">
        Details, Tilgungsplan und Sondertilgung findest du je Darlehen. Wie viel Schulden deine Bank insgesamt
        trägt, steht auf der{' '}
        <Link to="/spiel/$spielId/bank" params={{ spielId: SPIEL_ID }} className="text-primary underline">
          Bankseite
        </Link>
        .
      </p>
    </div>
  );
}
