import { challengePerId, challengeSpiel } from '@immo/content';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { meldeChallengeStart } from '../../challenge/fortschritt.ts';
import { knopfKritisch, knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { spielStore, useSpiel } from '../../spiel/app.ts';
import { weltFuerNeuesSpiel } from '../../spiel/welt.ts';
import { dauerText } from '../lernpfad/ansicht.ts';

/** Start einer Challenge (S-33): Lage, Aufgabe, Abschluss und Frist vorher; Ironman als bewusste Wahl mit Erklärung. */
export function ChallengeStart({ challengeId }: { challengeId: string }) {
  const c = challengePerId(challengeId);
  useSeitentitel(c ? c.titel : 'Challenge');
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const [ironman, setIronman] = useState(false);
  const [frage, setFrage] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!c) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Challenge {challengeId}</h1>
        <p className="text-muted">
          Diese Challenge gibt es nicht. Alle Challenges findest du in der Übersicht.
        </p>
        <Link to="/challenges" className={textLink}>
          Zu den Challenges
        </Link>
      </div>
    );
  }
  const laeuftHier = stand?.meta.challenge?.id === c.id;

  const starte = () => {
    try {
      const neu = challengeSpiel(c, weltFuerNeuesSpiel(), { ironman: ironman && c.ironmanErlaubt });
      if (!spielStore.ersetzeSpiel(neu, neu, [], [])) return;
      meldeChallengeStart(c.id);
      void navigate({ to: '/spiel/$spielId/cockpit', params: { spielId: SPIEL_ID } });
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="max-w-3xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/challenges"
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Challenges
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">{c.titel}</h1>
      <p className="mt-0 mb-3 max-w-prose text-lg">{c.aufgabe}</p>
      <p className="max-w-prose text-muted">{c.lage}</p>

      <section aria-labelledby="abschluss" className="mt-6 border-t border-border-decor pt-3">
        <h2 id="abschluss" className="mt-0 mb-2 text-xl">
          Daran erkennst du den Abschluss
        </h2>
        <ul className="m-0 list-disc pl-5">
          {c.abschluss.map((a) => (
            <li key={a.text} className="py-0.5">
              {a.text}
            </li>
          ))}
        </ul>
        <p className="mt-3 mb-0 text-muted">
          Frist: {c.fristMonate} Spielmonate ab deinem Start. Dauer: {dauerText(c.dauerMinuten)}.
        </p>
      </section>

      <fieldset className="mt-6 border-t border-border-decor p-0 pt-3">
        <legend className="mb-2 p-0 font-display text-xl font-semibold">Spielweise</legend>
        <label className="flex min-h-11 items-start gap-3 py-1">
          <input
            type="radio"
            name="spielweise"
            className="mt-1.5"
            checked={!ironman}
            onChange={() => setIronman(false)}
          />
          <span>
            <span className="font-medium">Mit Rückgängig</span>
            <span className="block text-muted">
              Du kannst Entscheidungen im laufenden Monat zurücknehmen.
            </span>
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3 py-1">
          <input
            type="radio"
            name="spielweise"
            className="mt-1.5"
            checked={ironman}
            disabled={!c.ironmanErlaubt}
            aria-describedby="ironman-text"
            onChange={() => setIronman(true)}
          />
          <span>
            <span className="font-medium">Ironman</span>
            <span id="ironman-text" className="block text-muted">
              {c.ironmanErlaubt
                ? 'Jede Entscheidung zählt sofort: kein Rückgängig, keine Checkpoints. So wie bei echten Verträgen.'
                : 'Für diese Challenge nicht vorgesehen.'}
            </span>
          </span>
        </label>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {laeuftHier ? (
          <Link to="/challenges/$id/ergebnis" params={{ id: c.id }} className={knopfPrimaer}>
            Zum Stand der Challenge
          </Link>
        ) : null}
        <button
          type="button"
          className={laeuftHier ? knopfUmriss : knopfPrimaer}
          disabled={ladezustand === 'laedt'}
          aria-expanded={stand ? frage : undefined}
          onClick={() => (stand ? setFrage(!frage) : starte())}
        >
          {laeuftHier ? 'Challenge neu beginnen' : 'Challenge beginnen'}
        </button>
      </div>
      {frage ? (
        <div className="mt-4 border-l-3 border-critical bg-critical-tint p-3" role="alert">
          <p className="m-0">
            Dein laufendes Spiel wird durch die Challenge ersetzt. Speichere es vorher unter{' '}
            <Link to="/spielstaende" className={textLink}>
              Spielstände
            </Link>
            , wenn du es behalten willst.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={knopfKritisch} onClick={starte}>
              Laufendes Spiel ersetzen und beginnen
            </button>
            <button type="button" className={knopfUmriss} onClick={() => setFrage(false)}>
              Abbrechen
            </button>
          </div>
        </div>
      ) : null}
      {fehler ? (
        <p role="alert" className="mt-4 text-critical">
          Die Challenge konnte nicht gestartet werden: {fehler}
        </p>
      ) : null}
    </div>
  );
}
