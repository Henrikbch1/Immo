import type { Energieausweis } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../knopf.ts';
import { AusweisBlatt } from './Ausweis.tsx';
import { ART_NAME, TRAEGER_NAME } from './texte.ts';

/** Abschnitt „Energieausweis“ im Exposé und am Objekt: eine Zeile mit dem Wichtigsten, das Dokument zum Aufklappen. */
export function AusweisBereich({
  a,
  flaecheM2x100,
  titelEbene: H = 'h2',
}: {
  a: Energieausweis | null;
  flaecheM2x100: number;
  titelEbene?: 'h2' | 'h3';
}) {
  return (
    <section aria-labelledby="energie-titel">
      <H id="energie-titel" className={`mt-0 mb-2 ${H === 'h2' ? 'text-xl' : 'text-lg'}`}>
        Energieausweis
      </H>
      {a ? (
        <details>
          <summary className="min-h-11 cursor-pointer py-2">
            Klasse {a.klasse}, {a.kennwert}&nbsp;kWh je m² und Jahr, {TRAEGER_NAME[a.traeger]}
          </summary>
          <div className="mt-1">
            <AusweisBlatt a={a} flaecheM2x100={flaecheM2x100} />
            <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
              {ART_NAME[a.art]}
              {a.art === 'VERBRAUCH'
                ? ': gemessen. Wer wenig heizt, drückt den Wert.'
                : ': berechnet aus Bauweise und Heizung, unabhängig von den Bewohnern.'}{' '}
              Der Kennwert ist im Spiel geschätzt.
            </p>
            <Link to="/lektion/$id" params={{ id: 'l35' }} className={`${textLinkZiel} mt-1`}>
              Lektion: Den Energieausweis lesen
            </Link>
          </div>
        </details>
      ) : (
        <p className="m-0 max-w-prose">
          Im Inserat fehlen die Angaben. Liegt ein Ausweis vor, gehören sie hinein. Spätestens bei der
          Besichtigung muss der Verkäufer ihn dir zeigen.
        </p>
      )}
    </section>
  );
}
