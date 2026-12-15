import { CHALLENGES, kernChallenge } from '@immo/content';
import { challengeErgebnis } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { Check, Circle, CircleDot, Play } from 'lucide-react';
import { challengeSpeicher } from '../../challenge/fortschritt.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { challengeListe, LISTEN_STATUS_TEXT, type ListenStatus, laufendeChallenge } from './ansicht.ts';

const STATUS_ICON: Record<ListenStatus, typeof Check> = {
  offen: Circle,
  laeuft: Play,
  erreicht: Check,
  versucht: CircleDot,
};

/**
 * Challenges (Z21 T7, 03 S-33): kurze Aufgaben mit festem Start und Frist. Liste mit Aufgabe, Dauer, Status und dem
 * Raster deines besten Laufs. Keine Punkte, keine Rangliste.
 */
export function Challenges() {
  useSeitentitel('Challenges');
  const { stand } = useSpiel();
  const f = challengeSpeicher.use();
  // „Läuft gerade“ nur, solange die Frist läuft; danach zählt das Ergebnis.
  const laufend = laufendeChallenge(stand, CHALLENGES);
  const offen =
    laufend && stand && challengeErgebnis(stand, weltDerApp(), kernChallenge(laufend))?.status === 'LAEUFT';
  const zeilen = challengeListe(CHALLENGES, f, offen ? laufend.id : undefined);
  return (
    <div className="max-w-4xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/akademie"
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Akademie
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">Challenges</h1>
      <p className="mt-0 max-w-prose text-lg text-muted">
        Eine Lage, eine Aufgabe, eine Frist in Spielmonaten. Der Markt ist fest: gleiche Entscheidungen führen
        immer zum gleichen Ergebnis. Danach vergleichst du deinen Weg mit einer Musterlösung.
      </p>
      <ul className="mt-6 list-none border-t border-border-decor p-0">
        {zeilen.map((z) => {
          const Icon = STATUS_ICON[z.status];
          return (
            <li
              key={z.id}
              className="grid gap-x-6 gap-y-1 border-b border-border-decor py-4 erweitert:grid-cols-[minmax(0,1fr)_12rem]"
            >
              <div>
                <Link
                  to="/challenges/$id"
                  params={{ id: z.id }}
                  className="inline-flex min-h-6 items-center font-display text-lg font-semibold text-fg no-underline hover:text-primary hover:underline"
                >
                  {z.titel}
                </Link>
                <p className="mt-0.5 mb-0 max-w-prose">{z.aufgabe}</p>
                {z.raster.length > 0 ? (
                  <p className="mt-1 mb-0 text-sm text-muted">
                    Bester Lauf: {z.raster.map((r) => `${r.titel} ${r.stufeText.toLowerCase()}`).join(', ')}.
                  </p>
                ) : null}
              </div>
              <p className="m-0 text-sm erweitert:text-right">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
                  {LISTEN_STATUS_TEXT[z.status]}
                </span>
                <span className="block text-muted">{z.dauerText}</span>
                {z.versuche > 0 ? (
                  <span className="block text-muted">
                    {z.versuche === 1 ? '1 Versuch' : `${z.versuche} Versuche`}
                  </span>
                ) : null}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
