import { lektionPerId, MENTOR, mentorKontext } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import type { MentorZustand } from '../mentor/useMentor.ts';
import { dauerText } from '../seiten/lektion/ansicht.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { GlossarSuche } from './GlossarSuche.tsx';
import { textLink } from './knopf.ts';

const HILFESTUFE_NAME = { 1: 'Lernmodus', 2: 'Standard', 3: 'Profi' } as const;

/** Verweis auf eine Seite im Spiel; ohne laufendes Spiel entfällt er. */
function Ziel({ pfad, children, spiel }: { pfad: string; children: string; spiel: boolean }) {
  if (!spiel) return null;
  return (
    <Link
      to={`/spiel/$spielId/${pfad}` as never}
      params={{ spielId: SPIEL_ID } as never}
      className={textLink}
    >
      {children}
    </Link>
  );
}

/**
 * Mentor-Panel O-03 (Z20 T7): nicht-modales Seitenpanel, ab 600 px rechts am Rand, darunter im Fluss über dem
 * Inhalt, damit es nie ein Eingabefeld verdeckt (AK-O03-4). Vier Blöcke in fester Reihenfolge: Kontext, Prüffragen,
 * Lernen, Hilfe. Fokus beim Öffnen auf die Überschrift, Esc schließt, der Fokus geht zurück zum Fragezeichen.
 */
export function MentorPanel({
  mentor,
  hilfestufe,
  onClose,
  ausloeser,
}: {
  mentor: MentorZustand;
  hilfestufe: 1 | 2 | 3 | null;
  onClose: () => void;
  ausloeser: RefObject<HTMLButtonElement | null>;
}) {
  const titel = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titel.current?.focus();
  }, []);
  const schliessen = () => {
    onClose();
    ausloeser.current?.focus();
  };
  const kontext = mentorKontext(mentor.bereich);
  const spiel = mentor.monat !== null;
  const lektionId = mentor.aktiv.map((a) => MENTOR.themen[a.thema].lektion).find(Boolean) ?? kontext.lektion;
  const lektion = lektionId ? lektionPerId(lektionId) : undefined;

  return (
    <section
      id="mentor-panel"
      aria-labelledby="mentor-panel-titel"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          schliessen();
        }
      }}
      className="col-start-2 mx-4 mb-4 rounded-blatt border border-border-decor bg-raised p-4 shadow-kante mittel:fixed mittel:inset-y-0 mittel:right-0 mittel:z-30 mittel:m-0 mittel:w-[22rem] mittel:overflow-y-auto mittel:rounded-none mittel:border-y-0 mittel:border-r-0 mittel:p-6"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 id="mentor-panel-titel" ref={titel} tabIndex={-1} className="m-0 text-2xl">
          Mentor
        </h2>
        <button
          type="button"
          onClick={schliessen}
          className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-bedien text-muted hover:bg-surface hover:text-fg"
        >
          <X aria-hidden size={20} />
          <span className="sr-only">Mentor schließen</span>
        </button>
      </div>
      <p className="mt-1 mb-0 text-sm text-muted">Erklärt und fragt nach. Entscheiden tust du.</p>

      <h3 className="mt-5 mb-1 text-lg">Was kann ich hier tun?</h3>
      <ul className="m-0 pl-5">
        {kontext.punkte.map((p) => (
          <li key={p.text} className="mt-1">
            {p.text}
            {p.ziel ? (
              <>
                {' '}
                <Ziel pfad={p.ziel} spiel={spiel}>
                  Öffnen
                </Ziel>
              </>
            ) : null}
          </li>
        ))}
      </ul>

      <h3 className="mt-5 mb-1 text-lg">Prüffragen</h3>
      {mentor.aktiv.length === 0 ? (
        <p className="m-0">
          Hier gibt es gerade nichts Besonderes. Frag mich gern etwas: Begriffe findest du unten im Glossar.
        </p>
      ) : (
        mentor.aktiv.map((a) => {
          const t = MENTOR.themen[a.thema];
          return (
            <div key={a.thema} className="mt-2 border-t border-border-decor pt-2">
              <p className="m-0 font-medium">{t.titel}</p>
              <p className="m-0 text-sm text-muted">{a.fakt}</p>
              {t.pruefFragen.map((f) => (
                <details key={f.frage} className="mt-1">
                  <summary className="min-h-6 cursor-pointer">{f.frage}</summary>
                  <p className="mt-1 mb-0 pl-4 text-sm">
                    {f.antwort}
                    {f.ziel ? (
                      <>
                        {' '}
                        <Ziel pfad={f.ziel.pfad} spiel={spiel}>
                          {f.ziel.beschriftung}
                        </Ziel>
                      </>
                    ) : null}
                  </p>
                </details>
              ))}
            </div>
          );
        })
      )}

      <h3 className="mt-5 mb-1 text-lg">Lernen</h3>
      {lektion ? (
        <p className="m-0">
          <Link to="/lektion/$id" params={{ id: lektion.id }} className={textLink}>
            {lektion.titel}
          </Link>
          <span className="text-sm text-muted">, {dauerText(lektion.minuten)}</span>
        </p>
      ) : null}
      <GlossarSuche beschriftung="Im Glossar nachschlagen" />

      <h3 className="mt-5 mb-1 text-lg">Hilfe</h3>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="font-medium">Strg+Enter</dt>
        <dd className="m-0">einen Monat weiter</dd>
        <dt className="font-medium">Strg+Z</dt>
        <dd className="m-0">letzte Aktion rückgängig</dd>
        <dt className="font-medium">Esc</dt>
        <dd className="m-0">Mentor schließen</dd>
      </dl>
      <p className="mt-2 mb-0 text-sm">
        {hilfestufe ? `Hilfestufe: ${HILFESTUFE_NAME[hilfestufe]}. ` : ''}
        <Link to="/einstellungen" className={textLink}>
          Hilfestufe und Hinweise einstellen
        </Link>
      </p>
    </section>
  );
}
