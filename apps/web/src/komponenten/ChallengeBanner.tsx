import { CHALLENGES, kernChallenge } from '@immo/content';
import { challengeErgebnis, type Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { fristText } from '../seiten/challenges/ansicht.ts';
import { weltDerApp } from '../spiel/welt.ts';
import { knopfUmriss } from './knopf.ts';

/** Banner während einer Challenge: Aufgabe und Frist; steht der Ausgang fest, der Weg zum Vergleich. */
export function ChallengeBanner({ stand, pfad }: { stand: Spielstand; pfad: string }) {
  const c = CHALLENGES.find((x) => x.id === stand.meta.challenge?.id);
  if (!c || pfad.startsWith('/challenges')) return null;
  const e = challengeErgebnis(stand, weltDerApp(), kernChallenge(c));
  if (!e) return null;
  const fertig = e.status !== 'LAEUFT';
  // Rand nach Ausgang: erreicht positiv, verfehlt Warnung, laufend Info (der Text nennt den Status immer mit).
  const rand =
    e.status === 'ERREICHT' ? 'border-positive' : e.status === 'VERFEHLT' ? 'border-warning' : 'border-info';
  return (
    <section aria-label="Challenge" role="status" className={`border-b bg-surface px-4 py-2 ${rand}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="m-0 max-w-prose">
          <span className="font-medium">{c.titel}.</span> {fertig ? fristText(e) : c.aufgabe}{' '}
          {fertig ? null : <span className="text-muted">{fristText(e)}.</span>}
        </p>
        <Link to="/challenges/$id/ergebnis" params={{ id: c.id }} className={knopfUmriss}>
          {fertig ? 'Zum Vergleich' : 'Stand ansehen'}
        </Link>
      </div>
    </section>
  );
}
