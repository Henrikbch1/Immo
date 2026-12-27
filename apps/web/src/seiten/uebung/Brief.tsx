import type { KostenArt } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { euro } from '../../spiel/texte.ts';
import { KOSTENART_TEXT } from '../abrechnung/texte.ts';

export interface BriefZeile {
  art: KostenArt;
  /** Kosten des Hauses; `null`, wenn der Betrag schon nur für die Wohnung gilt. */
  hausCent: number | null;
  anteilCent: number;
}

export interface BriefDaten {
  mieter: string;
  strasse: string;
  zeitraum: string;
  frist: string;
  flaecheM2x100: number;
  hausM2x100: number;
  zeilen: readonly BriefZeile[];
  /** Vom Vermieter getragener Teil der CO₂-Kosten, schon abgezogen. */
  co2VermieterCent: number;
  kostenCent: number;
  vorausCent: number;
  vorausText: string;
  /** Weniger als zwölf: Der Mieter trägt nur die Monate, in denen er dort gewohnt hat. */
  monate: number;
}

const m2 = (x100: number) => `${formatZahl(x100 / 100, x100 % 100 === 0 ? 0 : 2)}\u00a0m²`;
const zahl = 'tabular py-1.5 pl-3 text-right align-top';

/** Die fertige Nebenkostenabrechnung als Schreiben, mit den vier Mindestangaben. */
export function AbrechnungsBrief({ d }: { d: BriefDaten }) {
  const saldo = d.kostenCent - d.vorausCent;
  return (
    <article
      aria-labelledby="brief-titel"
      className="max-w-2xl rounded-blatt border border-border-control bg-raised p-4 shadow-kante mittel:p-8"
    >
      <p className="mt-0 mb-6">
        {d.mieter}
        <span className="block">{d.strasse}</span>
      </p>
      <h3 id="brief-titel" className="mt-0 mb-1 text-xl">
        Betriebskostenabrechnung
      </h3>
      <p className="mt-0 mb-4">
        Zeitraum {d.zeitraum}. Wohnung {m2(d.flaecheM2x100)}, ganzes Haus {m2(d.hausM2x100)}.
      </p>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">
          Betriebskosten mit Gesamtkosten des Hauses und Anteil der Wohnung
        </caption>
        <thead>
          <tr className="border-b border-border-control text-sm text-muted">
            <th scope="col" className="py-1.5 font-medium">
              Kostenart
            </th>
            <th scope="col" className={`${zahl} font-medium`}>
              Haus
            </th>
            <th scope="col" className={`${zahl} font-medium`}>
              Anteil
            </th>
          </tr>
        </thead>
        <tbody>
          {d.zeilen.map((z) => (
            <tr key={z.art} className="border-b border-border-decor">
              <th scope="row" className="py-1.5 font-normal">
                {KOSTENART_TEXT[z.art]}
                {z.hausCent === null ? (
                  <span className="block text-sm text-muted">
                    {z.art === 'HEIZUNG'
                      ? 'laut Messdienst, nach Verbrauch und Fläche'
                      : 'laut Bescheid, nur diese Wohnung'}
                  </span>
                ) : null}
              </th>
              <td className={zahl}>{z.hausCent === null ? '' : euro(z.hausCent, z.hausCent % 100 === 0)}</td>
              <td className={zahl}>{euro(z.anteilCent)}</td>
            </tr>
          ))}
        </tbody>
        <tbody>
          <tr>
            <th scope="row" colSpan={2} className="pt-3 font-medium">
              Kosten zusammen
            </th>
            <td className="tabular pt-3 pl-3 text-right font-medium">{euro(d.kostenCent)}</td>
          </tr>
          <tr>
            <th scope="row" colSpan={2} className="py-1 font-normal">
              Vorauszahlungen, {d.vorausText}
            </th>
            <td className="tabular py-1 pl-3 text-right">−{euro(d.vorausCent)}</td>
          </tr>
          <tr className="border-t border-border-control">
            <th scope="row" colSpan={2} className="py-2 font-display text-lg font-semibold">
              {saldo >= 0 ? 'Nachzahlung' : 'Guthaben'}
            </th>
            <td className="tabular py-2 pl-3 text-right font-display text-lg font-semibold">
              {euro(Math.abs(saldo))}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="mt-4 mb-0 text-sm">
        Verteilt nach Wohnfläche: Kosten des Hauses mal {m2(d.flaecheM2x100)} geteilt durch {m2(d.hausM2x100)}
        {d.monate < 12 ? `, davon ${d.monate} von 12 Monaten` : ''}. In den Heizkosten ist der Anteil des
        Vermieters an den CO₂-Kosten von {euro(d.co2VermieterCent)} schon abgezogen. Die Belege liegen zur
        Einsicht bereit. Einwendungen sind zwölf Monate ab Zugang möglich. Die Abrechnung muss bis {d.frist}{' '}
        zugehen.
      </p>
    </article>
  );
}
