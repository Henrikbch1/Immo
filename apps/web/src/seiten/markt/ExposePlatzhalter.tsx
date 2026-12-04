import { Link, useParams } from '@tanstack/react-router';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';

/** Platzhalter für das Exposé (S-13, Z6 T7): bis dahin führt der Link aus der Marktliste hierher. */
export function ExposePlatzhalter() {
  const { angebotId } = useParams({ strict: false }) as { angebotId?: string };
  const params = { spielId: SPIEL_ID } as { spielId: string };
  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl">Exposé</h1>
      <div className="mt-6 rounded-blatt border border-dashed border-border-control p-6">
        <p className="m-0 text-lg font-medium">Das Exposé folgt</p>
        <p className="mt-1 mb-4 text-muted">
          Die Detailseite zum Angebot {angebotId ?? ''} baut Sprint Z6 im nächsten Schritt. Bis dahin bleibt
          dir die Liste.
        </p>
        <Link to="/spiel/$spielId/markt" params={params} className={knopfUmriss}>
          Zurück zum Markt
        </Link>
      </div>
    </div>
  );
}
