import { formatProzentAusBp } from '@immo/ui';
import type { AnyFieldApi } from '@tanstack/react-form';
import { Formularfeld } from '../../komponenten/Formularfeld.tsx';
import { euro } from '../../spiel/texte.ts';
import { formatWert } from '../../texte/kennzahlen.ts';
import type { AnfrageAnsicht } from './ansicht.ts';

/** Meldung des ersten Prüffehlers eines Felds; zod liefert Objekte mit `message`. */
export function feldFehler(feld: AnyFieldApi): string | undefined {
  if (!feld.state.meta.isTouched && feld.state.meta.isPristine) return undefined;
  const e = feld.state.meta.errors[0] as { message?: string } | string | undefined;
  return typeof e === 'string' ? e : e?.message;
}

const BINDUNGEN = ['5', '10', '15', '20'] as const;

/** Schritt 1 (S-17): Darlehen, Zinsbindung, Tilgung; daneben Eigenkapital und Beleihungsauslauf (geschätzt). */
export function SchrittEckdaten({
  Feld,
  ansicht,
}: {
  // biome-ignore lint/suspicious/noExplicitAny: Feldkomponente aus `useForm`, Typ hängt am Formular.
  Feld: any;
  ansicht: AnfrageAnsicht;
}) {
  const e = ansicht.eckdaten;
  return (
    <div className="grid gap-x-10 gap-y-6 erweitert:grid-cols-2">
      <div className="space-y-4">
        <Feld name="darlehen">
          {(f: AnyFieldApi) => (
            <Formularfeld
              label="Darlehensbetrag"
              einheit="€"
              wert={f.state.value}
              onChange={f.handleChange}
              onBlur={f.handleBlur}
              fehler={feldFehler(f)}
              hinweis="Vorbelegt aus Kaufpreis und Eigenkapitalwunsch einer typischen Bank."
            />
          )}
        </Feld>
        <Feld name="zinsbindung">
          {(f: AnyFieldApi) => (
            <div>
              <label htmlFor="zinsbindung" className="block text-sm font-medium">
                Zinsbindung
              </label>
              <select
                id="zinsbindung"
                value={f.state.value}
                onChange={(ev) => f.handleChange(ev.target.value)}
                className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3"
              >
                {BINDUNGEN.map((j) => (
                  <option key={j} value={j}>
                    {j} Jahre
                  </option>
                ))}
              </select>
            </div>
          )}
        </Feld>
        <Feld name="tilgung">
          {(f: AnyFieldApi) => (
            <Formularfeld
              label="Anfängliche Tilgung"
              einheit="% im Jahr"
              wert={f.state.value}
              onChange={f.handleChange}
              onBlur={f.handleBlur}
              fehler={feldFehler(f)}
            />
          )}
        </Feld>
      </div>
      <dl className="m-0 space-y-3">
        <Wert
          titel="Eigenkapital für Kaufpreis und Nebenkosten"
          wert={e.ek ? formatWert(e.ek.wert, e.ek.einheit) : 'ohne Angabe'}
        />
        <Wert
          titel="Eigenkapitalquote"
          wert={e.ekQuote ? formatWert(e.ekQuote.wert, e.ekQuote.einheit) : 'ohne Angabe'}
        />
        <Wert
          titel="Beleihungsauslauf, geschätzt"
          wert={
            e.beleihungsauslauf
              ? formatWert(e.beleihungsauslauf.wert, e.beleihungsauslauf.einheit)
              : 'ohne Angabe'
          }
          zusatz="geschätzt: Als Marktwert nehmen wir deinen Kaufpreis an. Die Bank bewertet strenger."
        />
        <Wert titel="Sollzins, ungefähr" wert={zinsText(e.zins)} zusatz={rateText(e.zins)} />
      </dl>
    </div>
  );
}

function Wert({ titel, wert, zusatz }: { titel: string; wert: string; zusatz?: string }) {
  return (
    <div className="border-t border-border-decor pt-2">
      <dt className="text-sm font-medium text-muted">{titel}</dt>
      <dd className="m-0">
        <span className="tabular block font-display text-2xl font-semibold">{wert}</span>
        {zusatz ? <span className="block text-sm text-muted">{zusatz}</span> : null}
      </dd>
    </div>
  );
}

type Zins = AnfrageAnsicht['eckdaten']['zins'];

function zinsText(z: Zins): string {
  if (!z) return 'ohne Angabe';
  return z.vonBp === z.bisBp
    ? formatProzentAusBp(z.vonBp)
    : `${formatProzentAusBp(z.vonBp).replace(/\s%$/u, '')} bis ${formatProzentAusBp(z.bisBp)}`;
}

function rateText(z: Zins): string {
  if (!z)
    return 'Sobald Darlehen und Tilgung stehen, siehst du hier den Zins, mit dem die Banken etwa rechnen.';
  const rate =
    z.rateVonCent === z.rateBisCent
      ? euro(z.rateVonCent, true)
      : `${euro(z.rateVonCent, true)} bis ${euro(z.rateBisCent, true)}`;
  return `geschätzt: Rate etwa ${rate} im Monat. Den Zins legt jede Bank erst in ihrer Antwort fest.`;
}
