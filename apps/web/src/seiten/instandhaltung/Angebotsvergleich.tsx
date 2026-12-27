import type { BefehlDaten } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { anzahlMonate, euro } from '../../spiel/texte.ts';
import type { AngebotAnsicht, ProjektAnsicht } from './ansicht.ts';

interface Zeile {
  name: string;
  text: (o: AngebotAnsicht) => string;
  /** Kleinster Wert der Zeile ist der beste. Fehlt bei Zeilen ohne Rangfolge. */
  rang?: (o: AngebotAnsicht) => number;
}

function zeilen(p: ProjektAnsicht): Zeile[] {
  const foerderung = p.angebote.some((o) => o.foerderungCent > 0);
  const umlage = p.angebote.some((o) => o.umlageMonatCent !== null);
  return [
    { name: 'Preis', text: (o) => euro(o.kostenCent, true), rang: (o) => o.kostenCent },
    ...(foerderung
      ? [
          { name: 'Förderung', text: (o: AngebotAnsicht) => euro(o.foerderungCent, true) },
          {
            name: 'Du zahlst',
            text: (o: AngebotAnsicht) => euro(o.nettoCent, true),
            rang: (o: AngebotAnsicht) => o.nettoCent,
          },
        ]
      : []),
    { name: 'Mehrkosten im Bau', text: (o) => o.mehrkostenText, rang: (o) => -o.nr },
    {
      name: 'Preis im schlechtesten Fall',
      text: (o) => euro(o.hoechstensCent, true),
      rang: (o) => o.hoechstensCent,
    },
    { name: 'Bauzeit', text: (o) => anzahlMonate(o.dauerMonate), rang: (o) => o.dauerMonate },
    ...(umlage
      ? [
          {
            name: 'Mehrmiete im Monat, bis zu',
            text: (o: AngebotAnsicht) =>
              o.umlageMonatCent === null ? 'keine' : euro(o.umlageMonatCent, true),
            rang: (o: AngebotAnsicht) => -(o.umlageMonatCent ?? 0),
          },
        ]
      : []),
    {
      name: 'Mehr Wert der Wohnung, bis zu',
      text: (o) => euro(o.wertzuwachsCent, true),
      rang: (o) => -o.wertzuwachsCent,
    },
  ];
}

/** Drei Angebote nebeneinander: gleiche Zeile, gleiche Frage. Der beste Wert je Zeile ist fett. */
export function Angebotsvergleich({
  p,
  los,
}: {
  p: ProjektAnsicht;
  los: (d: BefehlDaten, ok: string) => void;
}) {
  const hinweise = [...new Set(p.angebote.map((o) => o.umlageHinweis).filter((h) => h !== null))];
  return (
    <div className="mt-4">
      <table className="w-full max-w-2xl border-collapse text-sm mittel:text-base">
        <caption className="mb-2 max-w-prose text-left text-muted">
          Drei Angebote für dieselbe Arbeit. Der beste Wert jeder Zeile ist fett.
        </caption>
        <thead>
          <tr className="border-b border-border-control">
            <td />
            {p.angebote.map((o) => (
              <th
                key={o.nr}
                scope="col"
                className="py-2 pl-2 text-right align-bottom font-display font-semibold"
              >
                {`Angebot\u00a0${o.nr}`}
                <span className="block font-sans text-sm font-normal text-muted">{o.qualitaetText}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zeilen(p).map((z) => {
            const werte = z.rang ? p.angebote.map(z.rang) : [];
            const bester = Math.min(...werte);
            const gleich = werte.every((w) => w === bester);
            return (
              <tr key={z.name} className="border-b border-border-decor">
                <th scope="row" className="py-2 pr-1 text-left font-normal text-muted">
                  {z.name}
                </th>
                {p.angebote.map((o, i) => (
                  <td
                    key={o.nr}
                    className={`tabular py-2 pl-2 text-right ${!gleich && werte[i] === bester ? 'font-semibold' : ''}`}
                  >
                    {z.text(o)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {hinweise.map((h) => (
        <p key={h} className="mt-2 mb-0 max-w-prose text-sm text-muted">
          {h}
        </p>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        {p.angebote.map((o) => (
          <button
            key={o.nr}
            type="button"
            className={knopfUmriss}
            onClick={() =>
              los({ typ: 'beauftragen', projektId: p.id, angebotNr: o.nr }, `Angebot ${o.nr} beauftragt.`)
            }
          >
            Angebot {o.nr} beauftragen
          </button>
        ))}
      </div>
      <p className="mt-2 mb-0 text-sm">
        <Link to="/uebung/angebote" className={textLinkZiel}>
          Angebote vergleichen üben
        </Link>
      </p>
    </div>
  );
}
