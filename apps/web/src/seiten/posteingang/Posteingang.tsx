import type { Spielstand } from '@immo/sim-core';
import { useParams, useSearch } from '@tanstack/react-router';
import { useSpiel } from '../../spiel/app.ts';
import { anzahlJeFilter, type PostFilter } from '../../spiel/auswertung.ts';
import { useAbschlussAnzeige } from '../../spiel/postAnzeige.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { NachrichtDetail } from './NachrichtDetail.tsx';
import { NachrichtenListe } from './NachrichtenListe.tsx';

export function Posteingang() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Posteingang" laedt={ladezustand === 'laedt'} />;
  return <PosteingangMitSpiel stand={stand} />;
}

function PosteingangMitSpiel({ stand }: { stand: Spielstand }) {
  const { nachrichtId } = useParams({ strict: false }) as { nachrichtId?: string };
  const suche = useSearch({ strict: false }) as { filter?: PostFilter };
  const anzahl = anzahlJeFilter(stand, useAbschlussAnzeige());
  const filter: PostFilter = suche.filter ?? (anzahl.offen > 0 ? 'offen' : 'info');
  const offen = nachrichtId !== undefined;

  return (
    <div className="max-w-6xl">
      <h1 className={`mt-0 text-3xl ${offen ? 'hidden erweitert:block' : ''}`}>Posteingang</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 erweitert:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className={offen ? 'hidden erweitert:block' : ''}>
          <NachrichtenListe stand={stand} filter={filter} anzahl={anzahl} aktivId={nachrichtId} />
        </div>
        <div className={offen ? '' : 'hidden erweitert:block'}>
          <div className="erweitert:sticky erweitert:top-[96px]">
            {nachrichtId ? (
              <NachrichtDetail key={nachrichtId} stand={stand} id={nachrichtId} filter={filter} />
            ) : (
              <p className="m-0 border-t border-border-decor pt-3 text-muted">
                Wähle links eine Nachricht, um sie zu lesen.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
