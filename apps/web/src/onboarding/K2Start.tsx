import { K2_SEED, szenarioK2 } from '@immo/sim-core';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfKritisch, knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { schalteHinweise } from './fortschritt.ts';

/** Einstieg ins Szenario K2 auf dem Startbildschirm (03 §3.8): ein normales Spiel, mit Hinweisen geführt. */
export function K2Start() {
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const [frage, setFrage] = useState(false);
  const laeuftK2 = stand?.meta.seed === K2_SEED;

  const starte = () => {
    const e = szenarioK2();
    const neu = spielStore.starte(e.profilId, undefined, {
      seed: e.seed,
      ...(e.hilfestufe ? { hilfestufe: e.hilfestufe } : {}),
    });
    if (!neu) return;
    schalteHinweise(K2_SEED, false);
    void navigate({ to: '/spiel/$spielId/cockpit', params: { spielId: SPIEL_ID } });
  };

  return (
    <section aria-labelledby="k2-titel" className="mt-10 max-w-[36rem] border-t border-border-decor pt-4">
      <h2 id="k2-titel" className="mt-0 mb-1 text-xl">
        Die erste Wohnung, geführt
      </h2>
      <p className="mt-0 mb-3 text-muted">
        Ein normales Spiel mit festem Start, in dem dich kurze Hinweise von der Suche bis zum Rückblick
        begleiten. Du kannst sie jederzeit überspringen.
      </p>
      {laeuftK2 ? (
        <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={textLink}>
          Das geführte Spiel läuft schon: weiterspielen
        </Link>
      ) : frage ? (
        <div className="border-l-3 border-critical bg-critical-tint p-3">
          <p className="m-0">
            Dein laufendes Spiel wird durch das geführte ersetzt. Speichere es vorher unter{' '}
            <Link to="/spielstaende" className={textLink}>
              Spielstände
            </Link>
            , wenn du es behalten willst.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={knopfKritisch} onClick={starte}>
              Geführtes Spiel starten
            </button>
            <button type="button" className={knopfUmriss} onClick={() => setFrage(false)}>
              Abbrechen
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={knopfUmriss}
          disabled={ladezustand === 'laedt'}
          onClick={() => (stand ? setFrage(true) : starte())}
        >
          Die erste Wohnung, geführt
        </button>
      )}
    </section>
  );
}
