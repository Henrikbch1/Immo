import { LEKTION_TITEL, MENTOR, type ThemaId } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { ausblenden, einblenden, type Hinweis, spaeter } from '../mentor/daempfung.ts';
import { mentorSpeicher } from '../mentor/verlauf.ts';
import { knopfUmriss, textLink } from './knopf.ts';
import { TextMitBegriffen } from './TextMitBegriffen.tsx';

/** Schon gezeigte Hinweise (Thema und Monat): jede Ansage nur einmal (03 O-03 A11y), ausführlich nur beim ersten Mal. */
const angesagt = new Set<string>();

/**
 * Proaktiver Hinweis des Mentors (03 O-03, K-26): kleine Karte oben im Inhalt, nie modal, ohne Fokusraub. Drei Knöpfe
 * (AK-O03-2): „Warum zeigst du mir das?“, „Später“ (bis zum nächsten Spielmonat), „Nicht mehr zu diesem Thema“
 * (mit Rückgängig, wieder einschaltbar in den Einstellungen). Auf den nächsten Seiten desselben Monats steht nur noch eine
 * Zeile mit „Lesen“, damit die Karte nicht auf jeder Seite den Inhalt verdrängt.
 */
export function MentorKarte({
  hinweis,
  fakt,
  monat,
}: {
  hinweis: Hinweis | null;
  fakt: string | null;
  monat: number | null;
}) {
  const [warum, setWarum] = useState(false);
  const [aus, setAus] = useState<ThemaId | null>(null);
  const [ansage, setAnsage] = useState('');
  // Stand beim Betreten der Seite: Was hier zum ersten Mal erscheint, bleibt bis zum Seitenwechsel ausführlich.
  const [vorher] = useState(() => new Set(angesagt));
  const [lesen, setLesen] = useState(false);
  const thema = hinweis ? MENTOR.themen[hinweis.thema] : null;
  const titelRef = useRef<HTMLHeadingElement>(null);

  // Der Knopf „Lesen“ verschwindet beim Aufklappen, also geht der Fokus auf die Überschrift.
  useEffect(() => {
    if (lesen) titelRef.current?.focus();
  }, [lesen]);

  useEffect(() => {
    if (!thema || monat === null) return;
    const k = `${thema.id}:${monat}`;
    if (angesagt.has(k)) return;
    angesagt.add(k);
    setAnsage(`Hinweis vom Mentor: ${thema.titel}`);
  }, [thema, monat]);

  const live = (
    <p className="sr-only" aria-live="polite">
      {ansage}
    </p>
  );

  if (aus) {
    const t = MENTOR.themen[aus];
    return (
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" role="status">
        <p className="m-0">
          Hinweise zu „{t.titel}“ sind aus. In den{' '}
          <Link to="/einstellungen" className={textLink}>
            Einstellungen
          </Link>{' '}
          kannst du sie wieder einschalten.
        </p>
        <button
          type="button"
          className={textLink}
          onClick={() => {
            mentorSpeicher.aendere((v) => einblenden(v, aus));
            setAus(null);
          }}
        >
          Rückgängig
        </button>
      </div>
    );
  }
  if (!hinweis || !thema || monat === null) return live;
  if (!lesen && vorher.has(`${thema.id}:${monat}`)) {
    return (
      <section
        aria-labelledby="mentor-hinweis-titel"
        className="mb-6 flex max-w-3xl flex-wrap items-center gap-x-5 border-l-4 border-l-primary pl-4"
      >
        <h2 id="mentor-hinweis-titel" className="m-0 text-base">
          <span className="font-normal text-muted">Mentor: </span>
          {thema.titel}
        </h2>
        <button
          type="button"
          className={`${textLink} min-h-11 cursor-pointer border-0 bg-transparent p-0`}
          aria-expanded={false}
          aria-describedby="mentor-hinweis-titel"
          onClick={() => setLesen(true)}
        >
          Lesen
        </button>
        <button
          type="button"
          className={`${textLink} min-h-11 cursor-pointer border-0 bg-transparent p-0`}
          onClick={() => mentorSpeicher.aendere((v) => spaeter(v, thema.id, monat))}
        >
          Später
        </button>
      </section>
    );
  }
  const lektionTitel = thema.lektion ? LEKTION_TITEL[thema.lektion] : undefined;
  return (
    <section
      aria-labelledby="mentor-hinweis-titel"
      className="mb-6 max-w-3xl rounded-blatt border border-border-decor border-l-4 border-l-primary bg-surface p-4"
    >
      {live}
      <p className="m-0 text-sm text-muted">Hinweis vom Mentor</p>
      <h2 id="mentor-hinweis-titel" ref={titelRef} tabIndex={-1} className="mt-0.5 mb-0 text-xl outline-none">
        {thema.titel}
      </h2>
      {fakt ? <p className="mt-2 mb-0 font-medium">{fakt}</p> : null}
      <p className="mt-1 mb-0 max-w-prose">
        <TextMitBegriffen text={thema.hinweis} />
      </p>
      {hinweis.reaktion === 'HINWEIS_PRUEFFRAGEN' ? (
        <>
          <h3 className="mt-3 mb-1 text-base">Fragen zum Prüfen</h3>
          <ul className="m-0 max-w-prose pl-5">
            {thema.pruefFragen.map((f) => (
              <li key={f.frage}>{f.frage}</li>
            ))}
          </ul>
        </>
      ) : null}
      {warum ? (
        <p id="mentor-warum" className="mt-3 mb-0 max-w-prose text-sm">
          {thema.warum}
        </p>
      ) : null}
      {thema.lektion && lektionTitel ? (
        <p className="mt-3 mb-0 text-sm">
          Zum Nachlesen:{' '}
          <Link to="/lektion/$id" params={{ id: thema.lektion }} className={textLink}>
            {lektionTitel}
          </Link>
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={knopfUmriss}
          aria-expanded={warum}
          aria-controls={warum ? 'mentor-warum' : undefined}
          onClick={() => setWarum((w) => !w)}
        >
          Warum zeigst du mir das?
        </button>
        <button
          type="button"
          className={knopfUmriss}
          onClick={() => mentorSpeicher.aendere((v) => spaeter(v, thema.id, monat))}
        >
          Später
        </button>
        <button
          type="button"
          className={knopfUmriss}
          onClick={() => {
            mentorSpeicher.aendere((v) => ausblenden(v, thema.id));
            setAus(thema.id);
          }}
        >
          Nicht mehr zu diesem Thema
        </button>
      </div>
    </section>
  );
}
