import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro } from '../../spiel/texte.ts';
import type { SteuernAnsicht, TabellenZeile } from './ansicht.ts';

type Erklaerung = 'afa' | 'ergebnis';

function Zahl({
  cent,
  fett = false,
  zeile,
  was,
  onErklaerung,
}: {
  cent: number;
  fett?: boolean;
  zeile?: TabellenZeile;
  was?: string;
  onErklaerung?: (e: Erklaerung) => void;
}) {
  const text = euro(cent, true);
  const k = zeile?.erklaerung;
  if (k && onErklaerung) {
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Wie wurde das berechnet? ${was ?? zeile?.titel}: ${text}`}
        onClick={() => onErklaerung(k)}
        className={`tabular min-h-6 rounded-bedien px-1 text-right underline decoration-dotted underline-offset-4 hover:decoration-solid ${fett ? 'font-semibold' : ''}`}
      >
        {text}
      </button>
    );
  }
  return <span className={`tabular ${fett ? 'font-semibold' : ''}`}>{text}</span>;
}

/**
 * Anlage-V-ähnliche Aufstellung (S-30): Posten in den Zeilen, Objekte in den Spalten, rechts die Summe. Kosten stehen negativ,
 * das Ergebnis in der Fußzeile. Jede Zeile mit Erklär-Karte ist ein Knopf mit Wort („Wie wurde das berechnet?“).
 */
export function AnlageV({
  a,
  onErklaerung,
}: {
  a: SteuernAnsicht;
  onErklaerung: (e: Erklaerung, objektId: string | null) => void;
}) {
  const mehrere = a.spalten.length > 1;
  const kopf = a.zeilen.filter((z) => z.art !== 'ergebnis');
  const ergebnis = a.zeilen.find((z) => z.art === 'ergebnis');
  const einzel = a.spalten.length === 1 ? (a.spalten[0]?.id ?? null) : null;
  return (
    <Scrollbereich name={`Anlage V ${a.jahr}`}>
      <table className={`w-full border-collapse text-left ${mehrere ? 'min-w-[26rem]' : ''}`}>
        <caption className="sr-only">
          Einnahmen, Werbungskosten und Abschreibung je Objekt im Jahr {a.jahr}, Kosten negativ
        </caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Posten
            </th>
            {a.spalten.map((s) => (
              <th key={s.id} scope="col" className="py-2 pr-4 text-right font-medium">
                {s.titel}
              </th>
            ))}
            {mehrere ? (
              <th scope="col" className="py-2 text-right font-medium">
                Summe
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {kopf.map((z) => {
            const stark = z.art === 'zwischensumme';
            return (
              <tr
                key={z.id}
                className={`border-b border-border-decor ${stark ? 'font-medium' : 'text-muted'}`}
              >
                <th
                  scope="row"
                  className={`py-2 pr-4 text-left ${stark ? 'font-medium' : 'pl-3 font-normal'}`}
                >
                  {z.titel}
                </th>
                {z.werte.map((w, i) => (
                  <td key={a.spalten[i]?.id} className="py-2 pr-4 text-right">
                    <Zahl
                      cent={w}
                      fett={stark}
                      {...(z.erklaerung ? { zeile: z } : {})}
                      was={`${z.titel}, ${a.spalten[i]?.titel ?? ''}`}
                      onErklaerung={(e) => onErklaerung(e, a.spalten[i]?.id ?? null)}
                    />
                  </td>
                ))}
                {mehrere ? (
                  <td className="py-2 text-right">
                    <Zahl cent={z.summe} fett={stark} />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
        {ergebnis ? (
          <tfoot>
            <tr className="border-t-2 border-fg">
              <th scope="row" className="py-2 pr-4 text-left font-semibold">
                {ergebnis.titel}
              </th>
              {ergebnis.werte.map((w, i) => (
                <td key={a.spalten[i]?.id} className="py-2 pr-4 text-right">
                  <Zahl
                    cent={w}
                    fett
                    zeile={ergebnis}
                    was={`${ergebnis.titel}, ${a.spalten[i]?.titel ?? ''}`}
                    onErklaerung={(e) => onErklaerung(e, a.spalten[i]?.id ?? einzel)}
                  />
                </td>
              ))}
              {mehrere ? (
                <td className="py-2 text-right">
                  <Zahl cent={ergebnis.summe} fett />
                </td>
              ) : null}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </Scrollbereich>
  );
}
