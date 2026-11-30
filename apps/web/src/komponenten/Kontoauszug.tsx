import type { Buchung } from '@immo/sim-core';
import { BUCHUNG_TEXT, euro, euroMitVorzeichen, monatKurz } from '../spiel/texte.ts';

/**
 * Buchungen als Kontoauszug, neueste zuerst. Ab 600 px vier Spalten (Monat, Buchung, Betrag, Saldo);
 * darunter zwei, Monat und Saldo stehen dann klein unter Buchung und Betrag.
 */
export function Kontoauszug({ buchungen, titelId }: { buchungen: readonly Buchung[]; titelId: string }) {
  const zeilen = [...buchungen].reverse();
  const zelle = 'border-b border-border-decor py-2 align-top';
  return (
    <table aria-labelledby={titelId} className="w-full border-collapse text-sm mittel:text-base">
      <thead>
        <tr className="text-left text-sm text-muted">
          <th scope="col" className={`${zelle} hidden pr-4 font-medium mittel:table-cell`}>
            Monat
          </th>
          <th scope="col" className={`${zelle} pr-4 font-medium`}>
            Buchung
          </th>
          <th scope="col" className={`${zelle} pr-4 text-right font-medium mittel:pr-6`}>
            Betrag
          </th>
          <th scope="col" className={`${zelle} hidden text-right font-medium mittel:table-cell`}>
            Saldo
          </th>
        </tr>
      </thead>
      <tbody>
        {zeilen.map((b, i) => (
          <tr key={`${b.monat}-${b.art}-${zeilen.length - i}`}>
            <td className={`${zelle} hidden pr-4 whitespace-nowrap text-muted mittel:table-cell`}>
              {monatKurz(b.monat)}
            </td>
            <td className={`${zelle} pr-4`}>
              {BUCHUNG_TEXT[b.art]}
              <span className="block text-xs text-muted mittel:hidden">{monatKurz(b.monat)}</span>
            </td>
            <td
              className={`${zelle} tabular pr-4 text-right whitespace-nowrap mittel:pr-6 ${b.betragCent < 0 ? 'text-critical' : ''}`}
            >
              {euroMitVorzeichen(b.betragCent)}
              <span className="block text-xs text-muted mittel:hidden">Saldo {euro(b.saldoNachCent)}</span>
            </td>
            <td
              className={`${zelle} tabular hidden text-right whitespace-nowrap mittel:table-cell ${b.saldoNachCent < 0 ? 'text-critical' : ''}`}
            >
              {euro(b.saldoNachCent)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
