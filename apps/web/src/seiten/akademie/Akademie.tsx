import { CHALLENGES, KAPITEL, LEKTIONEN } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { challengeSpeicher } from '../../challenge/fortschritt.ts';
import { GlossarSuche } from '../../komponenten/GlossarSuche.tsx';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { lektionSpeicher } from '../../lektion/fortschritt.ts';
import { useLernpfadFortschritt } from '../../lernpfad/fortschritt.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { dauerText } from '../lektion/ansicht.ts';

/**
 * Akademie (Z20, 03 S-33 bis S-35): ein Register mit drei Teilen. Lernpfad (Kapitel als kurze Spiele), Mikro-Lektionen
 * (zwei bis vier Minuten an deinem Fall) und Glossar. Status steht als Wort, nie nur als Farbe.
 */
export function Akademie() {
  useSeitentitel('Akademie');
  const lernpfad = useLernpfadFortschritt();
  const lektionen = lektionSpeicher.use();
  const kapitelFertig = KAPITEL.filter((k) => lernpfad.kapitel[k.id]?.abgeschlossen).length;
  const challenges = challengeSpeicher.use();
  const challengesFertig = CHALLENGES.filter((c) => challenges.challenges[c.id]?.erreicht).length;
  const lektionenFertig = LEKTIONEN.filter((l) => lektionen.lektionen[l.id]?.abgeschlossen).length;
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 text-3xl">Akademie</h1>
      <p className="max-w-prose text-lg text-muted">
        Hier lernst du die Werkzeuge, mit denen du im Spiel entscheidest: in Kapiteln, Challenges, kurzen
        Lektionen und im Glossar.
      </p>

      <section aria-labelledby="akademie-lernpfad" className="mt-6 border-t border-border-decor pt-4">
        <h2 id="akademie-lernpfad" className="m-0 text-2xl">
          Lernpfad
        </h2>
        <p className="mt-1 max-w-prose">
          Jedes Kapitel ist ein kurzes Spiel mit festem Start und ein bis zwei Lernzielen. Du hast{' '}
          {kapitelFertig} von {KAPITEL.length} Kapiteln abgeschlossen.
        </p>
        <Link to="/lernpfad" className={knopfUmriss}>
          Zum Lernpfad
        </Link>
      </section>

      <section aria-labelledby="akademie-challenges" className="mt-8 border-t border-border-decor pt-4">
        <h2 id="akademie-challenges" className="m-0 text-2xl">
          Challenges
        </h2>
        <p className="mt-1 max-w-prose">
          Kurze Aufgaben mit festem Markt und Frist, etwa eine Bankabsage beheben oder eine Liquiditätslücke
          schließen. Erreicht: {challengesFertig} von {CHALLENGES.length}.
        </p>
        <Link to="/challenges" className={knopfUmriss}>
          Zu den Challenges
        </Link>
      </section>

      <section aria-labelledby="akademie-glossar" className="mt-8 border-t border-border-decor pt-4">
        <h2 id="akademie-glossar" className="m-0 text-2xl">
          Glossar
        </h2>
        <GlossarSuche />
        <Link to="/glossar" className={`${textLinkZiel} mt-2`}>
          Alle Begriffe von A bis Z
        </Link>
      </section>

      <section aria-labelledby="akademie-lektionen" className="mt-8 border-t border-border-decor pt-4">
        <h2 id="akademie-lektionen" className="m-0 text-2xl">
          Mikro-Lektionen
        </h2>
        <p className="mt-1 max-w-prose">
          {LEKTIONEN.length} Kernlektionen, jede zwei bis vier Minuten, mit einer Rechnung an deinem Fall.
          Abgeschlossen: {lektionenFertig} von {LEKTIONEN.length}.
        </p>
        <ol className="mt-2 list-none p-0">
          {LEKTIONEN.map((l) => {
            const fertig = lektionen.lektionen[l.id]?.abgeschlossen;
            return (
              <li
                key={l.id}
                className="grid gap-x-4 border-b border-border-decor py-3 erweitert:grid-cols-[2.5rem_minmax(0,1fr)_9rem]"
              >
                <p className="tabular m-0 font-display text-xl font-semibold text-muted">{l.nummer}</p>
                <div>
                  <Link
                    to="/lektion/$id"
                    params={{ id: l.id }}
                    className="inline-flex min-h-6 items-center font-display text-lg font-semibold text-fg no-underline hover:text-primary hover:underline"
                  >
                    {l.titel}
                  </Link>
                  <p className="mt-0.5 mb-0 max-w-prose text-sm text-muted">{l.kernaussage}</p>
                </div>
                <p className="m-0 text-sm erweitert:text-right">
                  <span className="font-medium">{fertig ? 'abgeschlossen' : 'offen'}</span>
                  <span className="block text-muted">{dauerText(l.minuten)}</span>
                </p>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
