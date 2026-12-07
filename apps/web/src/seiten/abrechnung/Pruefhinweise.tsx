import { formatProzentAusBp } from '@immo/ui';
import { TriangleAlert } from 'lucide-react';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro, monatLang } from '../../spiel/texte.ts';
import type { AbrechnungSicht, WegPostenZeile } from './ansicht.ts';

/** Positionen der Abrechnung mit Prüfergebnis und Regelverweis (O-01 Ebene 3), soweit es nichts über versteckte Fehler verrät. */
export function Positionen({ a }: { a: AbrechnungSicht }) {
  const vorlaeufig = a.zeile.vorlaeufig;
  return (
    <section aria-labelledby={`pos-${a.id}`} className="mt-6">
      <h3 id={`pos-${a.id}`} className="mt-0 mb-2 text-lg">
        Positionen
      </h3>
      <Scrollbereich name="Positionen der Abrechnung">
        <table className="w-full min-w-[40rem] border-collapse text-left">
          <caption className="sr-only">
            Positionen der Abrechnung mit Kosten, {vorlaeufig ? 'umlagefähigem Betrag' : 'geforderter Umlage'}{' '}
            und Schlüssel
          </caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Position
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Kosten
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                {vorlaeufig ? 'Umlagefähig' : 'Gefordert'}
              </th>
              <th scope="col" className="py-2 font-medium">
                Schlüssel und Grund
              </th>
            </tr>
          </thead>
          <tbody>
            {a.positionen.map((p) => (
              <tr key={p.id} className="border-b border-border-decor align-top">
                <th scope="row" className="py-2 pr-4 font-[inherit]">
                  {p.name}
                  {p.nummer ? <span className="block text-sm text-muted">{p.nummer}</span> : null}
                </th>
                <td className="tabular py-2 pr-4 text-right">{euro(p.kostenCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{euro(p.betragCent, true)}</td>
                <td className="py-2">
                  {p.schluessel}
                  {p.hinweis ? <span className="block">{p.hinweis}</span> : null}
                  {p.regel ? <span className="block text-sm text-muted">Regel: {p.regel.titel}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scrollbereich>
      {a.leerstandCent > 0 ? (
        <p className="mt-3 mb-0 max-w-prose">
          Für die Monate ohne Mieter zahlst du {euro(a.leerstandCent, true)} selbst. Leerstand kannst du nicht
          umlegen.
        </p>
      ) : null}
      {a.eigentuemerCent > 0 ? (
        <p className="mt-2 mb-0 max-w-prose text-muted">
          Insgesamt bleiben {euro(a.eigentuemerCent, true)} bei dir, wegen Leerstand und nicht umlagefähiger
          Posten.
        </p>
      ) : null}
    </section>
  );
}

/** Fehler, die der Mieter bemerkt hat. Unentdeckte Fehler erscheinen hier nie. */
export function EntdeckteFehler({ a }: { a: AbrechnungSicht }) {
  if (a.fehlerEntdeckt.length === 0) return null;
  return (
    <section aria-labelledby={`fehler-${a.id}`} className="mt-6 max-w-prose">
      <h3 id={`fehler-${a.id}`} className="mt-0 mb-2 text-lg">
        Fehler, die dein Mieter gefunden hat
      </h3>
      <ul className="m-0 list-none space-y-2 p-0">
        {a.fehlerEntdeckt.map((f) => (
          <li key={`${f.position}-${f.entdeckt}-${f.text}`} className="flex items-start gap-1.5">
            <TriangleAlert aria-hidden size={16} strokeWidth={1.75} className="mt-1 shrink-0 text-warning" />
            <span>
              {f.text}
              {f.position ? ` Betroffen: ${f.position}.` : ''}{' '}
              {f.zuVielCent > 0
                ? `Du erstattest deinem Mieter ${euro(f.zuVielCent, true)}, die er zu viel gezahlt hat.`
                : 'Gezahlt hat dein Mieter den zu hohen Betrag nicht, du erstattest nichts.'}{' '}
              Entdeckt im {monatLang(f.entdeckt)}.
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Posten der WEG-Jahresabrechnung gegen den Wirtschaftsplan; Abweichungen über der Schwelle sind im Text markiert. */
export function WegAbrechnung({ jahr, zeilen }: { jahr: number; zeilen: readonly WegPostenZeile[] }) {
  return (
    <section aria-labelledby="weg-abr-titel" className="mt-10">
      <h2 id="weg-abr-titel" className="mt-0 mb-1 text-xl">
        WEG-Abrechnung {jahr}
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Die Verwaltung rechnet ihre Ist-Kosten gegen den Wirtschaftsplan ab. Weicht eine Position um mehr als
        zehn Prozent ab, schau sie dir an. Beschlüsse zur Abrechnung fasst die Versammlung.
      </p>
      <Scrollbereich name="Plan und Ist der WEG-Abrechnung">
        <table className="w-full min-w-[36rem] border-collapse text-left">
          <caption className="sr-only">Plan und Ist je Position der WEG-Abrechnung</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Position
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Plan
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Ist
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Abweichung
              </th>
              <th scope="col" className="py-2 font-medium">
                Einschätzung
              </th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => (
              <tr key={z.id} className="border-b border-border-decor align-top">
                <th scope="row" className="py-2 pr-4 font-[inherit]">
                  {z.name}
                </th>
                <td className="tabular py-2 pr-4 text-right">{euro(z.planCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{euro(z.istCent, true)}</td>
                <td className="tabular py-2 pr-4 text-right">{formatProzentAusBp(z.abweichungBp, 1)}</td>
                <td className="py-2">
                  {z.auffaellig ? (
                    <span className="inline-flex items-start gap-1.5">
                      <TriangleAlert
                        aria-hidden
                        size={16}
                        strokeWidth={1.75}
                        className="mt-1 shrink-0 text-warning"
                      />
                      {z.text}
                    </span>
                  ) : (
                    z.text
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scrollbereich>
    </section>
  );
}
