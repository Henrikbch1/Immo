import { KAPITEL } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';

/**
 * Einstieg in den Lernpfad auf dem Startbildschirm (S-01): ein Weg zu den Kapiteln, das geführte Spiel K2 bleibt eines davon.
 * Läuft schon ein Kapitel, führt der Link direkt dorthin zurück.
 */
export function LernpfadKarte() {
  const { stand } = useSpiel();
  const laeuft = stand?.meta.szenario
    ? KAPITEL.find((k) => k.szenario === stand.meta.szenario?.id)
    : undefined;
  return (
    <section
      aria-labelledby="lernpfad-titel"
      className="mt-10 max-w-[36rem] border-t border-border-decor pt-4"
    >
      <h2 id="lernpfad-titel" className="mt-0 mb-1 text-xl">
        Lernpfad
      </h2>
      <p className="mt-0 mb-3 text-muted">
        Kurze Kapitel mit festem Start und ein bis zwei Lernzielen: Bankfähig werden, die erste Wohnung
        kaufen, vermieten. Dazu eine Musterlösung unter klar genannten Annahmen. Wer schon sicherer ist, übt
        in Challenges mit Frist.
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link to="/lernpfad" className={knopfUmriss}>
          Zum Lernpfad
        </Link>
        <Link to="/challenges" className={textLink}>
          Challenges
        </Link>
        {laeuft ? (
          <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={textLink}>
            Zum laufenden Kapitel {laeuft.nummer}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
