import { Link } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { useSpiel } from '../spiel/app.ts';

/** Kennt die Kapitel und lädt deshalb die Inhalte, nur wenn eins läuft (P-03). */
const LaufendesKapitel = lazy(() => import('./LaufendesKapitel.tsx'));

/**
 * Einstieg in den Lernpfad auf dem Startbildschirm (S-01): ein Weg zu den Kapiteln, das geführte Spiel K2 bleibt eines davon.
 * Läuft schon ein Kapitel, führt der Link direkt dorthin zurück.
 */
export function LernpfadKarte() {
  const { stand } = useSpiel();
  const szenario = stand?.meta.szenario?.id;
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
        {szenario ? (
          <Suspense fallback={null}>
            <LaufendesKapitel szenario={szenario} />
          </Suspense>
        ) : null}
      </div>
    </section>
  );
}
