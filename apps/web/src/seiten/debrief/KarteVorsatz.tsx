import { pw } from '@immo/sim-core';
import { useId, useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { FehlerZeile } from '../instandhaltung/befehlMitFehler.tsx';
import type { DebriefAnsicht } from './ansicht.ts';

/** Karte 5: ein Vorsatz fürs nächste Jahr, frei oder aus Vorschlägen, dazu der Ausblick auf die Fristen. */
export function KarteVorsatz({
  a,
  fehler,
  onSpeichern,
}: {
  a: DebriefAnsicht;
  fehler: string;
  onSpeichern: (vorsatz: string) => void;
}) {
  const [text, setText] = useState(a.vorsatz);
  const feld = useId();
  const max = pw('debrief.vorsatz.zeichen');
  const gut = text.trim().length > 0 && text.trim().length <= max;
  return (
    <div>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Ein Vorsatz reicht. Er erscheint im nächsten Jahr als Lernziel.
      </p>
      {a.vorschlaege.length > 0 ? (
        <div className="mb-3">
          <p className="m-0 mb-1 text-sm font-medium">Vorschläge aus deinem Jahr</p>
          <div className="flex flex-wrap gap-2">
            {a.vorschlaege.map((v) => (
              <button key={v} type="button" className={`${knopfUmriss} text-left`} onClick={() => setText(v)}>
                {v}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <label htmlFor={feld} className="block text-sm font-medium">
        Dein Vorsatz fürs Jahr {a.naechstesJahr}
      </label>
      <textarea
        id={feld}
        value={text}
        maxLength={max}
        rows={3}
        onChange={(e) => setText(e.target.value)}
        aria-describedby={`${feld}-zaehler`}
        className="mt-1 w-full max-w-prose rounded-bedien border border-border-control bg-raised p-3 text-fg"
      />
      <p id={`${feld}-zaehler`} className="mt-1 mb-3 text-sm text-muted">
        {text.length} von {max} Zeichen
      </p>
      <FehlerZeile fehler={fehler} />
      <div className="mb-6 flex flex-wrap gap-3">
        <button
          type="button"
          className={knopfPrimaer}
          aria-disabled={gut ? undefined : true}
          onClick={() => {
            if (gut) onSpeichern(text);
          }}
        >
          Vorsatz speichern und {a.naechstesJahr} beginnen
        </button>
      </div>
      {a.fristen.length > 0 ? (
        <section aria-labelledby={`${feld}-fristen`}>
          <h2 id={`${feld}-fristen`} className="mt-0 mb-1 text-lg">
            Das steht {a.naechstesJahr} an
          </h2>
          <ol className="m-0 list-none p-0">
            {a.fristen.map((f) => (
              <li
                key={f.id}
                className="flex flex-wrap justify-between gap-x-6 border-b border-border-decor py-2"
              >
                <span>{f.titel}</span>
                <span className="text-muted">{f.monatText}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
