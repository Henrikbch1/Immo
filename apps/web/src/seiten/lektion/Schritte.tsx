import type { LektionSchritt } from '@immo/content';
import { useId, useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { TextMitBegriffen } from '../../komponenten/TextMitBegriffen.tsx';
import { type Fall, fallWert, rechne } from '../../lektion/rechnungen.ts';
import { reglerWert } from './ansicht.ts';

type Regler = Extract<LektionSchritt, { art: 'REGLER' }>;
type Rechnung = Extract<LektionSchritt, { art: 'RECHNUNG' }>;
type Frage = Extract<LektionSchritt, { art: 'FRAGE' }>;

/** Regler auf einem Feld des Falls: Pfeiltasten, Bild-auf und -ab wie bei jedem Schieberegler; der Wert steht daneben. */
export function ReglerSchritt({ s, fall, setze }: { s: Regler; fall: Fall; setze: (wert: number) => void }) {
  const id = useId();
  const wert = reglerWert(s, fall[s.feld]);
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
        min={s.spanne[0]}
        max={s.spanne[1]}
        step={s.schritt}
        value={wert}
        aria-valuetext={fallWert(s.feld, wert)}
        onChange={(e) => setze(Number(e.target.value))}
        className="mt-2 w-full max-w-md accent-primary"
      />
      <p className="mt-1 mb-0 flex max-w-md justify-between text-sm text-muted" aria-hidden>
        <span>{fallWert(s.feld, s.spanne[0])}</span>
        <span>{fallWert(s.feld, s.spanne[1])}</span>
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

/** Abschlussfrage: Auswahl als Radiogruppe, „Antwort prüfen“ zeigt richtig oder nicht in Worten und die Erklärung. */
export function FrageSchritt({ s, onBeantwortet }: { s: Frage; onBeantwortet: (richtig: boolean) => void }) {
  const name = useId();
  const [wahl, setWahl] = useState<number | null>(null);
  const [geprueft, setGeprueft] = useState<number | null>(null);
  const richtig = geprueft === s.richtig;
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="max-w-prose p-0 font-medium">{s.frage}</legend>
      <div className="mt-2 grid gap-1">
        {s.antworten.map((a, i) => (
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
            onBeantwortet(wahl === s.richtig);
          }}
        >
          Antwort prüfen
        </button>
      ) : (
        <div role="status" className="mt-3 max-w-prose border-l-4 border-l-primary pl-3">
          <p className="m-0 font-medium">
            {richtig ? 'Richtig.' : `Nicht ganz. Richtig ist: ${s.antworten[s.richtig]}`}
          </p>
          <p className="mt-1 mb-0">{s.erklaerung}</p>
        </div>
      )}
    </fieldset>
  );
}
