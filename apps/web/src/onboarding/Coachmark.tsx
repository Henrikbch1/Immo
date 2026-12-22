import { K2_SEED, K2_SZENARIO } from '@immo/sim-core';
import { Link, useRouterState } from '@tanstack/react-router';
import { knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';
import { bildschirmVon } from './bildschirm.ts';
import { markiereGesehen, schalteHinweise, useFortschritt } from './fortschritt.ts';
import { aktuellerSchritt, hinweisErlaubt } from './skript.ts';

/**
 * Hinweis (Coachmark, O-12) im Szenario K2: höchstens einer je Bildschirm und Spiel, nie modal, jederzeit
 * überspringbar. Er erscheint oben im Inhalt, wenn der aktuelle Schritt zum Bildschirm passt und nichts auf eine
 * Entscheidung wartet. Die Navigation bleibt unverändert (AK-K2-1, AK-K2-3).
 */
export function Coachmark() {
  const { stand } = useSpiel();
  const pfad = useRouterState({ select: (s) => s.location.pathname });
  const istK2 =
    stand?.meta.szenario?.id === K2_SZENARIO || (stand?.meta.seed === K2_SEED && !stand.meta.szenario);
  const seed = stand && istK2 ? stand.meta.seed : null;
  const f = useFortschritt(seed);
  if (!stand || !seed || !f || f.aus) return null;
  const screen = bildschirmVon(pfad);
  const schritt = aktuellerSchritt(stand, f);
  if (!screen || !schritt?.coachmark || schritt.screen !== screen || f.gesehen.includes(screen)) return null;
  if (!hinweisErlaubt(stand)) return null;
  return (
    <aside
      aria-label="Hinweis zum Einstieg"
      data-coachmark={screen}
      className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-l-3 border-info bg-info-tint p-3"
    >
      <p className="m-0 max-w-prose grow">
        <span className="font-medium">
          Schritt {schritt.nr} von 12: {schritt.titel}.
        </span>{' '}
        {schritt.coachmark.text}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={knopfUmriss} onClick={() => markiereGesehen(seed, screen)}>
          Verstanden
        </button>
        <button type="button" className={knopfUmriss} onClick={() => schalteHinweise(seed, true)}>
          Hinweise überspringen
        </button>
        {schritt.nr === 5 ? (
          <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={textLink}>
            Zum Markt
          </Link>
        ) : null}
      </div>
    </aside>
  );
}
