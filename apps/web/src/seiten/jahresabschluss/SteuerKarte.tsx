import { useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { euro } from '../../spiel/texte.ts';
import { FehlerZeile, useBefehlMitFehler } from '../instandhaltung/befehlMitFehler.tsx';
import type { SteuerVorschau } from './ansicht.ts';

/** Steuererklärung des Jahres: Vorschau der Wirkung, dann abgeben. Nach der Abgabe steht hier der Stand. */
export function SteuerKarte({ s, onFertig }: { s: SteuerVorschau; onFertig?: (t: string) => void }) {
  const [gesendet, setGesendet] = useState(false);
  const { los, fehler } = useBefehlMitFehler((t) => {
    setGesendet(true);
    onFertig?.(t);
  });
  return (
    <section id="steuer" aria-labelledby="steuer-titel" className="scroll-mt-20">
      <h2 id="steuer-titel" className="mt-0 mb-1 text-xl">
        Steuererklärung {s.jahr}
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">{s.statusText}.</p>
      <dl className="m-0 grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1">
        <dt>Ergebnis aus Vermietung</dt>
        <dd className="tabular m-0 text-right">{euro(s.summeVvCent, true)}</dd>
        <dt className="font-medium">{s.offen ? 'Steuer nach heutigem Stand' : 'Steuerwirkung'}</dt>
        <dd className="tabular m-0 text-right font-medium">{s.wirkungText}</dd>
      </dl>
      {s.offen ? (
        <>
          <p className="mt-3 mb-3 max-w-prose text-sm text-muted">
            Wenn du abgibst, sind die Zahlen für dieses Jahr eingefroren. Die Zahlung kommt mit dem Bescheid
            in den nächsten Monaten. Gibst du nicht ab, schätzt das Finanzamt.
          </p>
          <FehlerZeile fehler={fehler} />
          <button
            type="button"
            className={knopfPrimaer}
            disabled={gesendet}
            onClick={() =>
              los({ typ: 'steuererklaerungAbgeben', jahr: s.jahr }, `Steuererklärung ${s.jahr} abgegeben.`)
            }
          >
            Steuererklärung abgeben
          </button>
        </>
      ) : null}
    </section>
  );
}
