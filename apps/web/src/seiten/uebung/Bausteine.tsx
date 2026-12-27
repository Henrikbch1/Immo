/** Bausteine der Übungen: Unterlagen auf dem Tisch, Angaben, ein Rechenschritt und das Urteil dazu. */
import { parseDeZahl } from '@immo/ui';
import { type ReactNode, useId, useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';

/** So weit darf eine Eingabe neben dem Ergebnis liegen: Wer auf ganze Euro rundet, liegt richtig. */
const TOLERANZ_CENT = 100;

/** Eine Unterlage auf dem Tisch: Absender und Betreff, darunter der Inhalt. */
export function Unterlage({ von, betreff, children }: { von: string; betreff: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="mb-5 max-w-2xl rounded-blatt border border-border-control bg-raised p-4 shadow-kante"
    >
      <p className="m-0 text-sm text-muted">{von}</p>
      <h3 id={id} className="mt-0 mb-3 text-lg">
        {betreff}
      </h3>
      {children}
    </section>
  );
}

export function Angaben({ zeilen }: { zeilen: readonly (readonly [string, string])[] }) {
  return (
    <dl className="m-0">
      {zeilen.map(([name, wert]) => (
        <div
          key={name}
          className="flex justify-between gap-4 border-b border-border-decor py-1.5 last:border-b-0"
        >
          <dt>{name}</dt>
          <dd className="tabular m-0 shrink-0 text-right">{wert}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Urteil({ richtig, children }: { richtig: boolean; children: ReactNode }) {
  return (
    <div role="status" className="mt-3 max-w-prose border-l-4 border-l-primary pl-3">
      <p className="m-0 font-medium">{richtig ? 'Richtig.' : 'Nicht ganz.'}</p>
      <p className="mt-1 mb-0">{children}</p>
    </div>
  );
}

/** Eine Zahl ausrechnen: Eingabe in Euro, danach der Rechenweg. */
export function Rechnen({
  frage,
  loesungCent,
  weg,
  onGeloest,
  hilfe,
}: {
  frage: string;
  loesungCent: number;
  weg: ReactNode;
  hilfe: string;
  onGeloest: (richtig: boolean) => void;
}) {
  const [wert, setWert] = useState('');
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  const zahl = parseDeZahl(wert);
  return (
    <form
      onSubmit={(x) => {
        x.preventDefault();
        if (zahl === null || ergebnis !== null) return;
        const richtig = Math.abs(zahl * 100 - loesungCent) <= TOLERANZ_CENT;
        setErgebnis(richtig);
        onGeloest(richtig);
      }}
    >
      <p className="mt-0 mb-2 max-w-prose font-medium">{frage}</p>
      <div className="max-w-xs">
        <Zahlenfeld
          label="Dein Ergebnis"
          wert={wert}
          onChange={setWert}
          einheit="€"
          min={0}
          max={100_000}
          hinweis={hilfe}
        />
      </div>
      {ergebnis === null ? (
        <button type="submit" className={`${knopfPrimaer} mt-2`} aria-disabled={zahl === null}>
          Ergebnis prüfen
        </button>
      ) : (
        <Urteil richtig={ergebnis}>{weg}</Urteil>
      )}
    </form>
  );
}
