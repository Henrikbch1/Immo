import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro } from '../../spiel/texte.ts';
import { abschlussAnsicht, type JahresabschlussSuche, standardJahr } from './ansicht.ts';
import { Pflichten } from './Pflichten.tsx';
import { SteuerKarte } from './SteuerKarte.tsx';

function Leer() {
  return (
    <div className="rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">Noch kein Jahr abgeschlossen</p>
      <p className="mt-1 mb-3 max-w-prose text-muted">
        Der Jahresabschluss liegt ab Januar bereit, sobald ein Jahr zu Ende ist. Dann findest du hier die
        Pflichten des Jahres und den Rückblick.
      </p>
      <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
        Zum Cockpit
      </Link>
    </div>
  );
}

/** Jahresabschluss (03 §3.7 O-09): Stand am Jahresende, Pflichten mit Fristen und die Steuererklärung. */
export function Jahresabschluss({ suche }: { suche: JahresabschlussSuche }) {
  const { stand, ladezustand } = useSpiel();
  const [meldung, setMeldung] = useState('');
  const jahr = suche.jahr ?? (stand ? standardJahr(stand) : null);
  const a = useMemo(() => (stand && jahr !== null ? abschlussAnsicht(stand, jahr) : null), [stand, jahr]);

  if (!stand) {
    return (
      <div className="max-w-4xl">
        <h1 className="mt-0 mb-1 text-3xl">Jahresabschluss</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <Link to="/neu" className={knopfPrimaer}>
            Neues Spiel
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Jahresabschluss{a ? ` ${a.jahr}` : ''}</h1>
      {!a ? (
        <Leer />
      ) : (
        <>
          <p className="mt-0 mb-1 max-w-prose text-lg">
            Dein Vermögen lag am Jahresende bei {a.vermoegenText}.
          </p>
          <p className="mt-0 mb-4 max-w-prose text-muted">
            Girokonto {euro(a.schnappschuss.giroCent, true)}, Marktwert deiner Objekte{' '}
            {euro(a.schnappschuss.marktwertCent, true)}, Restschulden{' '}
            {euro(a.schnappschuss.restschuldCent, true)}.
          </p>
          {a.jahre.length > 1 ? (
            <nav aria-label="Jahr wählen" className="mb-4 flex flex-wrap gap-x-4">
              {a.jahre.map((j) =>
                j === a.jahr ? (
                  <span key={j} aria-current="page" className="font-medium">
                    {j}
                  </span>
                ) : (
                  <Link
                    key={j}
                    to="/spiel/$spielId/jahresabschluss"
                    params={{ spielId: SPIEL_ID }}
                    search={{ jahr: j } as never}
                    className={textLinkZiel}
                  >
                    {j}
                  </Link>
                ),
              )}
            </nav>
          ) : null}
          <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
            {meldung}
          </p>
          <section aria-labelledby="pflichten-titel" className="mb-8">
            <h2 id="pflichten-titel" className="mt-0 mb-1 text-xl">
              Pflichten {a.jahr}
            </h2>
            <p className="mt-0 mb-2 text-muted">
              {a.offen === 0
                ? 'Alles erledigt.'
                : a.offen === 1
                  ? 'Eine Pflicht ist offen. Die Reihenfolge ist egal.'
                  : `${a.offen} Pflichten sind offen. Die Reihenfolge ist egal.`}
            </p>
            <Pflichten pflichten={a.pflichten} />
          </section>
          {a.steuer ? <SteuerKarte s={a.steuer} onFertig={setMeldung} /> : null}
          <section aria-labelledby="rueckblick-titel" className="mt-8">
            <h2 id="rueckblick-titel" className="mt-0 mb-1 text-xl">
              Bericht und Rückblick
            </h2>
            <p className="mt-0 mb-3 max-w-prose text-muted">
              {a.debrief === 'ABGESCHLOSSEN'
                ? 'Du hast den Rückblick abgeschlossen. Du kannst ihn jederzeit noch einmal ansehen.'
                : a.debrief === 'UEBERSPRUNGEN'
                  ? 'Du hast den Rückblick übersprungen. Du kannst ihn jederzeit nachholen.'
                  : 'Der Rückblick dauert drei bis fünf Minuten und lässt sich jederzeit unterbrechen. Die Pflichten musst du dafür nicht erledigt haben.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/spiel/$spielId/debrief"
                params={{ spielId: SPIEL_ID }}
                search={{ jahr: a.jahr } as never}
                className={a.debrief === 'ABGESCHLOSSEN' ? knopfUmriss : knopfPrimaer}
              >
                {a.debrief === 'ABGESCHLOSSEN'
                  ? 'Rückblick noch einmal ansehen'
                  : a.debrief === 'UEBERSPRUNGEN'
                    ? 'Rückblick nachholen'
                    : 'Rückblick starten'}
              </Link>
              <Link
                to="/spiel/$spielId/jahresbericht"
                params={{ spielId: SPIEL_ID }}
                search={{ jahr: a.jahr } as never}
                className={knopfUmriss}
              >
                Jahresbericht lesen
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
