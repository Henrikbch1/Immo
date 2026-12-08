import type { Vorschau } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { euro, euroMitVorzeichen, monatLang } from '../spiel/texte.ts';

/** Monate mit höchstens einer Nachkommastelle und geschütztem Leerzeichen vor der Einheit. */
function monate(n: number): string {
  const r = Math.round(n * 10) / 10;
  return `${formatZahl(r, Number.isInteger(r) ? 0 : 1)}\u00a0${r === 1 ? 'Monat' : 'Monate'}`;
}

function monateText(n: number | null): string {
  return n === null ? 'keine laufenden Ausgaben' : monate(n);
}

function delta(v: number | null, n: number | null): string {
  if (v === null || n === null) return '';
  const d = Math.round((n - v) * 10) / 10;
  return `${d >= 0 ? '+' : '−'}${monate(Math.abs(d))}`;
}

/** Vorher → Nachher (K-17, O-04, O-05): Kernwerte mit Δ und Vorzeichen, dazu wann die Wirkung eintritt. */
export function VorherNachher({ vorschau }: { vorschau: Vorschau }) {
  const { vorher: v, nachher: n } = vorschau;
  const alle: Array<[string, string, string, string, boolean]> = [
    [
      'Kontostand jetzt',
      euro(v.liquiditaetCent, true),
      euro(n.liquiditaetCent, true),
      euroMitVorzeichen(n.liquiditaetCent - v.liquiditaetCent, true),
      n.liquiditaetCent !== v.liquiditaetCent,
    ],
    [
      'Kontostand nach allen offenen Zahlungen',
      euro(v.liquiditaetNachZahlungenCent, true),
      euro(n.liquiditaetNachZahlungenCent, true),
      euroMitVorzeichen(n.liquiditaetNachZahlungenCent - v.liquiditaetNachZahlungenCent, true),
      n.liquiditaetNachZahlungenCent !== v.liquiditaetNachZahlungenCent,
    ],
    [
      'Überschuss im Monat',
      euro(v.cfMonatCent, true),
      euro(n.cfMonatCent, true),
      euroMitVorzeichen(n.cfMonatCent - v.cfMonatCent, true),
      n.cfMonatCent !== v.cfMonatCent,
    ],
    [
      'Reichweite nach allen Zahlungen',
      monateText(v.reichweiteMonate),
      monateText(n.reichweiteMonate),
      delta(v.reichweiteMonate, n.reichweiteMonate),
      v.reichweiteMonate !== n.reichweiteMonate,
    ],
  ];
  // Zeilen ohne Wirkung weglassen: Nullzeilen sind Rauschen und verdecken, was sich wirklich ändert.
  const zeilen = alle.filter((z) => z[4]);
  if (zeilen.length === 0 && vorschau.zahlungen.length === 0) {
    return (
      <p className="m-0 text-sm text-muted">
        Das ändert deinen Kontostand, deinen Überschuss und deine Reichweite jetzt nicht.
      </p>
    );
  }
  return (
    <div>
      {zeilen.length > 0 ? (
        <table className="w-full border-collapse text-left text-sm">
          <caption className="mb-1 text-left font-medium">
            Vorher und nachher, ab {monatLang(vorschau.wirkungAb)}
          </caption>
          <thead>
            <tr className="border-b border-border-decor text-muted">
              <th scope="col" className="py-1 pr-3 font-medium">
                Kennzahl
              </th>
              <th scope="col" className="py-1 pr-3 font-medium">
                Vorher
              </th>
              <th scope="col" className="py-1 pr-3 font-medium">
                Nachher
              </th>
              <th scope="col" className="py-1 font-medium">
                Veränderung
              </th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map(([titel, a, b, d]) => (
              <tr key={titel} className="border-b border-border-decor">
                <th scope="row" className="py-1 pr-3 font-normal">
                  {titel}
                </th>
                <td className="tabular py-1 pr-3">{a}</td>
                <td className="tabular py-1 pr-3">{b}</td>
                <td className="tabular py-1 font-medium">{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {vorschau.zahlungen.length > 0 ? (
        <ul className="mt-2 mb-0 list-none p-0 text-sm text-muted">
          {vorschau.zahlungen.map((z) => (
            <li key={`${z.art}-${z.von}`} className="tabular">
              {z.art === 'KAUFPREIS'
                ? 'Kaufpreis'
                : z.art === 'GREST'
                  ? 'Grunderwerbsteuer'
                  : z.art === 'NOTAR_GRUNDBUCH'
                    ? 'Notar und Grundbuch'
                    : 'Maklerprovision'}
              : {euro(-z.betragCent, true)},{' '}
              {z.von === z.bis
                ? `im ${monatLang(z.von)}`
                : `zwischen ${monatLang(z.von)} und ${monatLang(z.bis)}`}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
