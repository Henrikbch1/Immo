import { CHALLENGES, KAPITEL, LEKTIONEN, LEKTIONEN_JE_BEREICH } from '@immo/content';
import { HISTORISCHE_SZENARIEN } from '@immo/data';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { challengeSpeicher } from '../../challenge/fortschritt.ts';
import { GlossarSuche } from '../../komponenten/GlossarSuche.tsx';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { lektionSpeicher } from '../../lektion/fortschritt.ts';
import { useLernpfadFortschritt } from '../../lernpfad/fortschritt.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { lokalerSpeicher } from '../../spiel/lokal.ts';
import { uebungSpeicher } from '../../uebung/fortschritt.ts';
import { BEREICH, dauerText } from '../lektion/ansicht.ts';
import { nochGeplant } from '../lernpfad/ansicht.ts';
import { uebungStand } from '../uebung/ansicht.ts';

/** Aufgeklappte Bereiche, damit die Liste nach einer Lektion so dasteht wie vorher. */
const offenSpeicher = lokalerSpeicher<{ offen: string[] }>('immo.akademie', { offen: [] });

/**
 * Akademie (Z20, 03 S-33 bis S-35): Lernpfad (Kapitel als kurze Spiele), Challenges, Übung am Grundriss, Glossar und
 * Mikro-Lektionen (zwei bis vier Minuten), nach Bereichen aufklappbar (13 §4 Paket 6). Status steht als Wort, nie nur als Farbe.
 */
export function Akademie() {
  useSeitentitel('Akademie');
  const lernpfad = useLernpfadFortschritt();
  const lektionen = lektionSpeicher.use();
  const { offen } = offenSpeicher.use();
  const uebung = uebungSpeicher.use();
  const geplant = nochGeplant(KAPITEL).length;
  const kapitelFertig = KAPITEL.filter((k) => lernpfad.kapitel[k.id]?.abgeschlossen).length;
  const challenges = challengeSpeicher.use();
  const challengesFertig = CHALLENGES.filter((c) => challenges.challenges[c.id]?.erreicht).length;
  const lektionenFertig = LEKTIONEN.filter((l) => lektionen.lektionen[l.id]?.abgeschlossen).length;
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 text-3xl">Akademie</h1>
      <p className="max-w-prose text-lg text-muted">
        Hier lernst du die Werkzeuge, mit denen du im Spiel entscheidest: in Kapiteln, Challenges, kurzen
        Lektionen, einer Übung am Grundriss und im Glossar.
      </p>

      <section aria-labelledby="akademie-lernpfad" className="mt-6 border-t border-border-decor pt-4">
        <h2 id="akademie-lernpfad" className="m-0 text-2xl">
          Lernpfad
        </h2>
        <p className="mt-1 max-w-prose">
          Jedes Kapitel ist ein kurzes Spiel mit festem Start und ein bis zwei Lernzielen. Du hast{' '}
          {kapitelFertig} von {KAPITEL.length} spielbaren Kapiteln abgeschlossen
          {geplant > 0 ? `, ${geplant} ${geplant === 1 ? 'weiteres ist' : 'weitere sind'} geplant` : ''}. Dazu
          kommen {HISTORISCHE_SZENARIEN.length} historische Szenarien.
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

      <section aria-labelledby="akademie-uebung" className="mt-8 border-t border-border-decor pt-4">
        <h2 id="akademie-uebung" className="m-0 text-2xl">
          Übung: Schnitt erkennen
        </h2>
        <p className="mt-1 max-w-prose">
          Zwei Grundrisse mit gleicher Fläche, eine Entscheidung. Jede Runde zeigt neue Wohnungen.{' '}
          {uebungStand(uebung.letzte)}
        </p>
        <Link to="/uebung/schnitt" className={knopfUmriss}>
          Grundrisse vergleichen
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
          {LEKTIONEN.length} kurze Lektionen in {LEKTIONEN_JE_BEREICH.length} Bereichen, jede zwei bis vier
          Minuten. Abgeschlossen: {lektionenFertig} von&nbsp;{LEKTIONEN.length}.
        </p>
        <div className="mt-3 border-t border-border-decor">
          {LEKTIONEN_JE_BEREICH.map(({ bereich, lektionen: liste }) => {
            const erledigt = liste.filter((l) => lektionen.lektionen[l.id]?.abgeschlossen).length;
            return (
              <details
                key={bereich}
                className="group border-b border-border-decor"
                open={offen.includes(bereich)}
                onToggle={(e) => {
                  const auf = e.currentTarget.open;
                  if (auf === offen.includes(bereich)) return;
                  offenSpeicher.schreibe({
                    offen: auf ? [...offen, bereich] : offen.filter((x) => x !== bereich),
                  });
                }}
              >
                <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 py-3 hover:bg-surface erweitert:grid-cols-[1.25rem_minmax(0,1fr)_11rem]">
                  <ChevronRight aria-hidden className="mt-1 size-5 text-primary group-open:rotate-90" />
                  <span>
                    <h3 className="m-0 text-lg">{BEREICH[bereich].titel}</h3>
                    <span className="block max-w-prose text-muted">{BEREICH[bereich].text}</span>
                  </span>
                  <span className="col-start-2 text-sm text-muted erweitert:col-start-3 erweitert:text-right">
                    {erledigt} von {liste.length} abgeschlossen
                  </span>
                </summary>
                <ol className="m-0 list-none border-t border-border-decor p-0 pl-8">
                  {liste.map((l) => (
                    <li
                      key={l.id}
                      className="grid gap-x-4 border-b border-border-decor py-3 last:border-b-0 erweitert:grid-cols-[minmax(0,1fr)_9rem]"
                    >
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
                        <span className="font-medium">
                          {lektionen.lektionen[l.id]?.abgeschlossen ? 'abgeschlossen' : 'offen'}
                        </span>
                        <span className="block text-muted">{dauerText(l.minuten)}</span>
                      </p>
                    </li>
                  ))}
                </ol>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
