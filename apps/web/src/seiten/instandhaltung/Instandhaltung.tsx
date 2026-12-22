import type { Spielstand } from '@immo/sim-core';
import { Link, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { objektName } from '../../spiel/namen.ts';
import { instandhaltungAnsicht } from './ansicht.ts';
import { Bauteilplan } from './Bauteilplan.tsx';
import { MassnahmenPlaner } from './MassnahmenPlaner.tsx';
import { Versicherungen } from './Versicherungen.tsx';

/** Inhalt von S-24: Bauteilplan, Maßnahmen mit Wirtschaftlichkeit und Tracker, Versicherungen. */
export function InstandhaltungBereich({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const [meldung, setMeldung] = useState('');
  const a = useMemo(() => instandhaltungAnsicht(stand, objektId), [stand, objektId]);
  if (!a) return <InstandhaltungLeer />;
  return (
    <div>
      <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
        {meldung}
      </p>
      <Bauteilplan bauteile={a.bauteile} />
      <MassnahmenPlaner a={a} onFertig={setMeldung} />
      <Versicherungen a={a} onFertig={setMeldung} />
    </div>
  );
}

/** Leerzustand: ohne Wohnung im Bestand gibt es kein Gebäude. */
export function InstandhaltungLeer() {
  return (
    <div className="rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">Noch kein Gebäude</p>
      <p className="mt-1 mb-0 max-w-prose text-muted">
        Bauteile, Maßnahmen und Versicherungen gibt es ab dem Übergang von Nutzen und Lasten. Bis dahin gehört
        dir noch nichts, das du instand halten könntest.
      </p>
    </div>
  );
}

/** S-24 als eigene Seite, erreichbar aus dem Reiter „Kosten und Instandhaltung“. */
export function Instandhaltung() {
  const { objektId } = useParams({ strict: false }) as { objektId: string };
  const { stand, ladezustand } = useSpiel();
  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <ObjektLink objektId={objektId} reiter="kosten" className={textLinkZiel}>
          {stand ? objektName(stand, objektId) : 'Objekt'}
        </ObjektLink>
      </p>
      <h1 className="mt-0 mb-3 text-3xl wrap-anywhere">Instandhaltung und Modernisierung</h1>
      {stand ? (
        <InstandhaltungBereich stand={stand} objektId={objektId} />
      ) : ladezustand === 'laedt' ? (
        <p className="text-muted">Dein Spielstand wird geladen.</p>
      ) : (
        <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
          Zum Bestand
        </Link>
      )}
    </div>
  );
}
