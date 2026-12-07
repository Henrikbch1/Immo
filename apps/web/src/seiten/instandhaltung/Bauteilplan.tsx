import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro } from '../../spiel/texte.ts';
import type { BauteilZeile } from './ansicht.ts';

/**
 * Bauteilplan als Tabelle (AK-S24 A11y): Alter, Zustand nach deinem Wissen, erwartete Erneuerung als Spanne und die
 * Kosten des Austauschs. Den wahren Zustand kennst du nur über Unterlagen, Besichtigung oder Nachweis.
 */
export function Bauteilplan({ bauteile }: { bauteile: BauteilZeile[] }) {
  return (
    <section aria-labelledby="bauteilplan-titel" className="mt-8">
      <h2 id="bauteilplan-titel" className="mt-0 mb-1 text-xl">
        Bauteile und ihre Erneuerung
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Wann ein Bauteil wirklich ausfällt, weißt du nicht. Die Spanne folgt aus Alter und deinem Wissen über
        den Zustand. Mit Unterlagen oder einer Besichtigung wird sie enger.
      </p>
      <Scrollbereich name="Bauteile mit Alter, Zustand und erwarteter Erneuerung">
        <table className="w-full min-w-[36rem] border-collapse text-left">
          <caption className="sr-only">Bauteile mit Alter, Zustand, erwarteter Erneuerung und Kosten</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Bauteil
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Alter
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Zustand nach deinem Wissen
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Erneuerung
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Kosten
              </th>
            </tr>
          </thead>
          <tbody>
            {bauteile.map((b) => (
              <tr key={b.typ} className="border-b border-border-decor align-top">
                <th scope="row" className="py-2 pr-4 text-left font-[inherit]">
                  {b.name}
                  <span className="block text-sm font-normal text-muted">{b.eigentumText}</span>
                </th>
                <td className="py-2 pr-4">
                  {b.alterText}
                  <span className="block text-sm text-muted">{b.lebensdauerText}</span>
                </td>
                <td className="py-2 pr-4">{b.wissenText}</td>
                <td className="py-2 pr-4">
                  {b.ausgefallen ? <strong>Ausgefallen</strong> : b.erneuerungText}
                </td>
                <td className="tabular py-2 text-right">{euro(b.kostenCent, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scrollbereich>
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        Die Kosten sind der Austausch gleichartig. Bei Gemeinschaftseigentum steht dein Anteil.
      </p>
    </section>
  );
}
