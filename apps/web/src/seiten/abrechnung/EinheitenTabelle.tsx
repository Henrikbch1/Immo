import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { einheitKurz } from '../../spiel/namen.ts';
import { euro } from '../../spiel/texte.ts';
import type { AbrechnungSicht } from './ansicht.ts';
import { STATUS_TEXT } from './texte.ts';

/** Tabelle je Einheit (K-09): Vorauszahlung, Kosten, Saldo, Frist. Vor dem Erstellen sind die Zahlen vorläufig. */
export function EinheitenTabelle({
  objektId,
  zeilen,
}: {
  objektId: string;
  zeilen: readonly AbrechnungSicht[];
}) {
  return (
    <Scrollbereich name="Abrechnung je Einheit">
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <caption className="sr-only">
          Abrechnung je Einheit mit Vorauszahlung, Kosten, Saldo und Frist
        </caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Einheit
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Vorauszahlung
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Kosten
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Saldo
            </th>
            <th scope="col" className="py-2 font-medium">
              Frist
            </th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map(({ zeile: z }) => (
            <tr key={z.abrechnungId} className="border-b border-border-decor align-top">
              <th scope="row" className="py-2 pr-4 font-[inherit]">
                <ObjektLink objektId={objektId} einheitId={z.einheitId} className={textLinkZiel}>
                  {einheitKurz(z.einheitId)}
                </ObjektLink>
                <span className="block text-sm text-muted">
                  {STATUS_TEXT[z.status]}
                  {z.vorlaeufig ? ', Zahlen vorläufig' : ''}
                </span>
              </th>
              <td className="tabular py-2 pr-4 text-right">{euro(z.vorauszahlungCent, true)}</td>
              <td className="tabular py-2 pr-4 text-right">{euro(z.kostenCent, true)}</td>
              <td className="py-2 pr-4">{z.saldoText}</td>
              <td className="py-2">{z.fristText}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scrollbereich>
  );
}
