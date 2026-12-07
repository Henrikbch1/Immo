import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro } from '../../spiel/texte.ts';
import type { BauteilZeile } from './ansicht.ts';

/**
 * Bauteilplan als Tabelle (AK-S24 A11y): Alter, Zustand nach deinem Wissen, erwartete Erneuerung als Spanne und die
 * Kosten des Austauschs. Den wahren Zustand kennst du nur über Unterlagen, Besichtigung oder Nachweis. Unter der Breite
 * `mittel` steht jedes Bauteil als Registereintrag (Begriff und Wert untereinander), ohne seitliches Scrollen.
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
      <ul className="m-0 list-none border-t border-border-decor p-0 mittel:hidden">
        {bauteile.map((b) => (
          <li key={b.typ} className="border-b border-border-decor py-3">
            <h3 className="m-0 text-base">{b.name}</h3>
            <p className="mt-0 mb-2 text-sm text-muted">{b.eigentumText}</p>
            <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Alter</dt>
              <dd className="m-0">
                {b.alterText}
                <span className="block text-sm text-muted">{b.lebensdauerText}</span>
              </dd>
              <dt className="text-muted">Zustand</dt>
              <dd className="m-0">{b.wissenText}</dd>
              <dt className="text-muted">Erneuerung</dt>
              <dd className="m-0">{b.ausgefallen ? <strong>Ausgefallen</strong> : b.erneuerungText}</dd>
              <dt className="text-muted">Kosten</dt>
              <dd className="tabular m-0">{euro(b.kostenCent, true)}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden mittel:block">
        <Scrollbereich name="Bauteile mit Alter, Zustand und erwarteter Erneuerung">
          <table className="w-full min-w-[36rem] border-collapse text-left">
            <caption className="sr-only">
              Bauteile mit Alter, Zustand, erwarteter Erneuerung und Kosten
            </caption>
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
      </div>
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        Die Kosten sind der Austausch gleichartig. Bei Gemeinschaftseigentum steht dein Anteil.
      </p>
    </section>
  );
}
