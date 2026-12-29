import type { WissensZeile } from './ansicht.ts';

/** Lange Wörter trennen erst, wenn die Spalte zu schmal wird: Sonst schiebt „Eigentümergemeinschaft“ die Tabelle am Handy aus dem Bild. */
const trennbar = (name: string) =>
  name.replace(/(Eigentümer|Erhaltungs|Sanierungs)(?=gemeinschaft|rücklage|bedarf)/g, '$1\u00ad');

/**
 * Tabelle „Was du weißt“ (S-13): je Merkmal der beste Wissensstand. Ungeprüftes steht in Muted, Geprüftes in voller
 * Schrift mit Quelle und Monat. Der Stand steht immer als Text da, nie nur über Farbe.
 */
export function Wissensangabe({ zeilen, haus = false }: { haus?: boolean; zeilen: readonly WissensZeile[] }) {
  return (
    <table className="w-full table-fixed border-collapse text-left">
      <caption className="sr-only">Was du über {haus ? 'das Haus' : 'die Wohnung'} weißt</caption>
      <thead>
        <tr className="border-b border-border-control text-sm text-muted">
          <th scope="col" className="w-2/5 py-2 pr-4 font-medium">
            Merkmal
          </th>
          <th scope="col" className="py-2 font-medium">
            Stand
          </th>
        </tr>
      </thead>
      <tbody>
        {zeilen.map(({ merkmal, name, anzeige }) => (
          <tr
            key={merkmal}
            data-merkmal={merkmal}
            data-stand={anzeige.art}
            className="border-b border-border-decor align-top"
          >
            <th scope="row" className="py-3 pr-4 font-medium">
              {trennbar(name)}
            </th>
            <td
              className={`py-3 pl-3 ${anzeige.art === 'geprueft' ? 'border-l-3 border-l-primary' : 'border-l-3 border-l-transparent'}`}
            >
              <span className={`tabular block ${anzeige.art === 'unbekannt' ? 'text-muted' : 'font-medium'}`}>
                {anzeige.text}
              </span>
              {anzeige.quelle ? <span className="block text-sm text-muted">{anzeige.quelle}</span> : null}
              {anzeige.hinweis ? <span className="block text-sm text-muted">{anzeige.hinweis}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
