import { euro } from '../../spiel/texte.ts';
import type { BruecheZeile } from './ansicht.ts';

/**
 * Brücke „Cashflow ist nicht das steuerliche Ergebnis“: eine Tabelle vom Ergebnis zum Geld, das bei dir ankommt. Beträge mit
 * Vorzeichen, jede Zeile erklärt in einem Satz, warum sie nur das Ergebnis oder nur das Konto betrifft.
 */
export function Bruecke({ zeilen }: { zeilen: BruecheZeile[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">
        Vom steuerlichen Ergebnis zum Cashflow der Bewirtschaftung vor Steuern
      </caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Posten</th>
          <th scope="col">Betrag</th>
        </tr>
      </thead>
      <tbody>
        {zeilen.map((z) => {
          const summe = z.art === 'summe';
          return (
            <tr key={z.id} className={summe ? 'border-t-2 border-fg' : 'border-b border-border-decor'}>
              <th scope="row" className="py-2 pr-4 text-left font-normal">
                <span className={summe ? 'font-semibold' : 'font-medium'}>{z.titel}</span>
                <span className="block text-sm text-muted">{z.hinweis}</span>
              </th>
              <td className={`tabular py-2 text-right align-top ${summe ? 'font-semibold' : ''}`}>
                {z.art === 'plus' ? `+${euro(z.cent, true)}` : euro(z.cent, true)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
