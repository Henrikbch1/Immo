import type { LektionSchritt } from '@immo/content';
import { type ReactNode, useId, useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { TextMitBegriffen } from '../../komponenten/TextMitBegriffen.tsx';
import { type Fall, fallWert, rechne } from '../../lektion/rechnungen.ts';
import { reglerSpanne } from './ansicht.ts';

type Regler = Extract<LektionSchritt, { art: 'REGLER' }>;
type Rechnung = Extract<LektionSchritt, { art: 'RECHNUNG' }>;
type Frage = Extract<LektionSchritt, { art: 'FRAGE' }>;

/** Regler auf einem Feld des Falls: Pfeiltasten, Bild-auf und -ab wie bei jedem Schieberegler; der Wert steht daneben. */
export function ReglerSchritt({
  s,
  fall,
  start,
  setze,
}: {
  s: Regler;
  fall: Fall;
  /** Fall vor dem ersten Ziehen: Er legt die Spanne fest, sonst würde sie beim Ziehen springen. */
  start: Fall;
  setze: (wert: number) => void;
}) {
  const id = useId();
  const wert = fall[s.feld];
  const [von, bis] = reglerSpanne(s, start[s.feld]);
  return (
    <div>
      {s.text ? (
        <p className="mt-0 max-w-prose">
          <TextMitBegriffen text={s.text} />
        </p>
      ) : null}
      <label htmlFor={id} className="flex flex-wrap items-baseline justify-between gap-2 font-medium">
        {s.beschriftung}
        <output htmlFor={id} className="tabular font-display text-xl font-semibold">
          {fallWert(s.feld, wert)}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={von}
        max={bis}
        step={s.schritt}
        value={wert}
        aria-valuetext={fallWert(s.feld, wert)}
        onChange={(e) => setze(Number(e.target.value))}
        className="mt-2 w-full max-w-md accent-primary"
      />
      <p className="mt-1 mb-0 flex max-w-md justify-between text-sm text-muted" aria-hidden>
        <span>{fallWert(s.feld, von)}</span>
        <span>{fallWert(s.feld, bis)}</span>
      </p>
    </div>
  );
}

/** Mini-Rechnung: Kennzahlen der Kernfunktion als Liste; Kennzahlen mit Herleitung öffnen die Erklär-Karte. */
export function RechnungSchritt({
  s,
  fall,
  erklaere,
}: {
  s: Rechnung;
  fall: Fall;
  erklaere: (kennzahlen: ReturnType<typeof rechne>['kennzahlen'], schluessel: string) => void;
}) {
  const r = rechne(s.funktion, fall);
  return (
    <div>
      {s.text ? (
        <p className="mt-0 max-w-prose">
          <TextMitBegriffen text={s.text} />
        </p>
      ) : null}
      <dl className="m-0 max-w-md">
        {r.zeilen.map((z) => (
          <div
            key={z.titel}
            className="flex items-baseline justify-between gap-4 border-b border-border-decor py-2"
          >
            <dt className="text-muted">{z.titel}</dt>
            <dd className="m-0 text-right">
              {z.schluessel && r.kennzahlen[z.schluessel] ? (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={`${z.titel}: ${z.wert}. Wie wurde das berechnet?`}
                  onClick={() => erklaere(r.kennzahlen, z.schluessel ?? '')}
                  className="tabular rounded-bedien font-display text-lg font-semibold text-primary underline decoration-dotted underline-offset-4 hover:no-underline"
                >
                  {z.wert}
                </button>
              ) : (
                <span className="tabular font-display text-lg font-semibold">{z.wert}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {r.hinweis ? <p className="mt-2 mb-0 max-w-prose text-sm text-muted">{r.hinweis}</p> : null}
    </div>
  );
}

/**
 * Frage mit Auswahl als Radiogruppe. „Antwort prüfen“ zeigt richtig oder nicht in Worten und die Erklärung. `children` steht
 * zwischen Frage und Antworten, etwa eine Zeichnung.
 */
export function Auswahl({
  frage,
  antworten,
  richtig,
  erklaerung,
  onBeantwortet,
  wahl,
  setWahl,
  reihe = false,
  children,
}: {
  frage: string;
  antworten: readonly string[];
  richtig: number;
  erklaerung: string;
  onBeantwortet?: ((richtig: boolean) => void) | undefined;
  wahl: number | null;
  setWahl: (i: number) => void;
  /** Kurze Antworten nebeneinander. */
  reihe?: boolean;
  children?: ReactNode;
}) {
  const name = useId();
  const [geprueft, setGeprueft] = useState<number | null>(null);
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="max-w-prose p-0 font-medium">{frage}</legend>
      {children}
      <div className={reihe ? 'mt-3 flex flex-wrap gap-x-6 gap-y-1' : 'mt-2 grid gap-1'}>
        {antworten.map((a, i) => (
          <label
            key={a}
            className="flex min-h-11 max-w-prose items-center gap-3 rounded-bedien px-2 hover:bg-surface"
          >
            <input
              type="radio"
              name={name}
              checked={wahl === i}
              onChange={() => setWahl(i)}
              disabled={geprueft !== null}
              className="accent-primary"
            />
            <span>{a}</span>
          </label>
        ))}
      </div>
      {geprueft === null ? (
        <button
          type="button"
          className={`${knopfPrimaer} mt-3`}
          aria-disabled={wahl === null}
          onClick={() => {
            if (wahl === null) return;
            setGeprueft(wahl);
            onBeantwortet?.(wahl === richtig);
          }}
        >
          Antwort prüfen
        </button>
      ) : (
        <div role="status" className="mt-3 max-w-prose border-l-4 border-l-primary pl-3">
          <p className="m-0 font-medium">
            {geprueft === richtig ? 'Richtig.' : `Nicht ganz. Richtig ist: ${antworten[richtig]}`}
          </p>
          <p className="mt-1 mb-0">
            <TextMitBegriffen text={erklaerung} />
          </p>
        </div>
      )}
    </fieldset>
  );
}

/** Abschlussfrage der Lektion. */
export function FrageSchritt({ s, onBeantwortet }: { s: Frage; onBeantwortet: (richtig: boolean) => void }) {
  const [wahl, setWahl] = useState<number | null>(null);
  return (
    <Auswahl
      frage={s.frage}
      antworten={s.antworten}
      richtig={s.richtig}
      erklaerung={s.erklaerung}
      onBeantwortet={onBeantwortet}
      wahl={wahl}
      setWahl={setWahl}
    />
  );
}

/** Merkliste: Stichwort und ein, zwei Sätze dazu. */
export function ListeSchritt({ s }: { s: Extract<LektionSchritt, { art: 'LISTE' }> }) {
  return (
    <dl className="m-0 max-w-prose">
      {s.punkte.map((p) => (
        <div
          key={p.titel}
          className="grid gap-x-6 border-b border-border-decor py-2 last:border-b-0 erweitert:grid-cols-[10rem_minmax(0,1fr)]"
        >
          <dt className="font-semibold">{p.titel}</dt>
          <dd className="m-0">
            <TextMitBegriffen text={p.text} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Kleine Tabelle mit Zeilenköpfen; auf schmalen Geräten bricht der Text um, statt zu scrollen. */
export function TabelleSchritt({ s }: { s: Extract<LektionSchritt, { art: 'TABELLE' }> }) {
  return (
    <div>
      <table className="w-full max-w-2xl border-collapse text-left">
        <caption className="sr-only">{s.titel}</caption>
        <thead>
          <tr>
            {s.kopf.map((k) => (
              <th
                key={k}
                scope="col"
                className="border-b border-border-control py-2 pr-4 align-bottom font-medium text-muted last:pr-0"
              >
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.zeilen.map((z) => (
            <tr key={z[0]}>
              {z.map((x, i) =>
                i === 0 ? (
                  <th
                    key={i}
                    scope="row"
                    className="border-b border-border-decor py-2 pr-4 align-top font-semibold"
                  >
                    {x}
                  </th>
                ) : (
                  <td key={i} className="tabular border-b border-border-decor py-2 pr-4 align-top last:pr-0">
                    {x}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {s.text ? (
        <p className="mt-3 mb-0 max-w-prose">
          <TextMitBegriffen text={s.text} />
        </p>
      ) : null}
    </div>
  );
}
