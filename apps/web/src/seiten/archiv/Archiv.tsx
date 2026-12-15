import { Link } from '@tanstack/react-router';
import { useId, useMemo, useState } from 'react';
import { knopfPrimaer, textLink } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { ART_NAME, archivEintraege, filtere } from './ansicht.ts';

/**
 * Archiv (03 S-36, Z20 T9): Rückblicke, Kauf-Rückblicke und Tagebuch-Notizen, neueste zuerst, mit Suche. Neue Notizen
 * gehen direkt ins Tagebuch.
 */
export function Archiv() {
  useSeitentitel('Archiv');
  const { stand } = useSpiel();
  const befehl = useBefehl();
  const sucheId = useId();
  const [suche, setSuche] = useState('');
  const [notiz, setNotiz] = useState('');
  const [meldung, setMeldung] = useState<string | null>(null);
  const alle = useMemo(() => {
    if (!stand) return [];
    const regionen = weltDerApp().regionen;
    const name = (id: string) => {
      const o = stand.objekte[id];
      const r = o ? regionen.find((x) => x.id === o.regionId) : undefined;
      return r ? `Objekt ${id} in ${r.name}` : `Objekt ${id}`;
    };
    return archivEintraege(stand, name);
  }, [stand]);
  const treffer = filtere(alle, suche);

  if (!stand) {
    return (
      <div className="max-w-3xl">
        <h1 className="mt-0 text-3xl">Archiv</h1>
        <p className="text-muted">Das Archiv gehört zu deinem Spiel. Starte oder lade ein Spiel.</p>
      </div>
    );
  }

  const speichern = () => {
    const a = befehl({ typ: 'tagebuchNotiz', text: notiz });
    if (a.ok) {
      setNotiz('');
      setMeldung('Notiz gespeichert.');
    } else setMeldung(FEHLER_TEXTE[a.fehler.code]);
  };

  return (
    <div className="max-w-3xl">
      <h1 className="mt-0 text-3xl">Archiv</h1>
      <p className="max-w-prose text-muted">
        Deine Rückblicke, Kauf-Rückblicke und Notizen, die neuesten zuerst.
      </p>

      <div className="mt-4 flex max-w-md flex-col gap-1">
        <label htmlFor={sucheId} className="font-medium">
          Im Archiv suchen
        </label>
        <input
          id={sucheId}
          type="search"
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
          className="min-h-11 rounded-bedien border border-border-control bg-raised px-3"
        />
      </div>
      <p className="mt-2 text-sm text-muted" aria-live="polite">
        {treffer.length === alle.length
          ? `${alle.length} Einträge`
          : `${treffer.length} von ${alle.length} Einträgen`}
      </p>

      {alle.length === 0 ? (
        <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch nichts im Archiv</p>
          <p className="mt-1 mb-0 text-muted">
            Rückblicke kommen nach jedem Jahresabschluss, Kauf-Rückblicke zwölf Monate nach einem Kauf.
            Notizen kannst du jederzeit unten schreiben.
          </p>
        </div>
      ) : (
        <ol className="m-0 list-none p-0">
          {treffer.map((e) => (
            <li key={e.schluessel} className="border-b border-border-decor py-3">
              <p className="m-0 text-sm text-muted">
                {ART_NAME[e.art]}, {monatLang(e.monat)}
              </p>
              <p className="m-0 font-medium">
                {e.ziel && 'jahr' in e.ziel ? (
                  <Link
                    to="/spiel/$spielId/debrief"
                    params={{ spielId: SPIEL_ID }}
                    search={{ jahr: e.ziel.jahr } as never}
                    className={textLink}
                  >
                    {e.titel}
                  </Link>
                ) : e.ziel && e.art === 'REVIEW' ? (
                  <Link
                    to="/spiel/$spielId/bestand/$objektId/review"
                    params={{ spielId: SPIEL_ID, objektId: e.ziel.objektId } as never}
                    className={textLink}
                  >
                    {e.titel}
                  </Link>
                ) : (
                  e.titel
                )}
              </p>
              <p className="mt-0.5 mb-0 max-w-prose whitespace-pre-line">{e.text}</p>
            </li>
          ))}
        </ol>
      )}

      <section aria-labelledby="archiv-notiz" className="mt-8">
        <h2 id="archiv-notiz" className="m-0 text-xl">
          Notiz ins Tagebuch
        </h2>
        <label htmlFor="archiv-notiz-text" className="mt-1 block text-sm text-muted">
          Was willst du dir merken? Die Notiz bekommt den aktuellen Spielmonat.
        </label>
        <textarea
          id="archiv-notiz-text"
          rows={3}
          maxLength={500}
          value={notiz}
          onChange={(e) => setNotiz(e.target.value)}
          className="mt-1 w-full max-w-prose rounded-bedien border border-border-control bg-surface p-2"
        />
        <p className="m-0 min-h-5 text-sm" role="status">
          {meldung}
        </p>
        <button type="button" className={knopfPrimaer} onClick={speichern}>
          Notiz speichern
        </button>
      </section>
    </div>
  );
}
