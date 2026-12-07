import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { steuernAnsicht } from '../steuern/ansicht.ts';

/** Reiter „Steuern“ im Objekt-Detail: der Satz zu Steuer und Cashflow dieses Objekts, die Tabelle steht in S-30. */
export function SteuernReiter({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const a = steuernAnsicht(stand, { objekt: objektId });
  return (
    <section aria-labelledby="steuer-reiter-titel">
      <h2 id="steuer-reiter-titel" className="mt-0 mb-2 text-xl">
        Steuern dieses Objekts
      </h2>
      {a ? (
        <>
          <p className="mt-0 mb-1 text-sm text-muted">{a.standText}</p>
          <p className="mt-0 mb-4 max-w-prose text-lg">{a.satz}</p>
        </>
      ) : (
        <p className="mt-0 mb-4 max-w-prose text-muted">
          Für dieses Objekt gibt es noch keine Zahlen. Sie entstehen mit dem ersten Monat nach dem Übergang.
        </p>
      )}
      <Link
        to="/spiel/$spielId/steuern"
        params={{ spielId: SPIEL_ID }}
        search={{ objekt: objektId } as never}
        className={knopfPrimaer}
      >
        Anlage V und Bescheide ansehen
      </Link>
    </section>
  );
}
