import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { Aufloesungen } from './Aufloesungen.tsx';
import { berichtAnsicht, type JahresberichtSuche, neuestesAbschlussJahr } from './ansicht.ts';
import { aufloesungAnsicht } from './aufloesung.ts';
import { augeAnsicht } from './auge.ts';
import { DeinAuge } from './DeinAuge.tsx';
import { Kernzahlen } from './Kernzahlen.tsx';
import { Lernfortschritt } from './Lernfortschritt.tsx';
import { VermoegensWasserfall } from './VermoegensWasserfall.tsx';

function Leer() {
  return (
    <div className="rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">Noch kein Jahresbericht</p>
      <p className="mt-1 mb-3 max-w-prose text-muted">
        Der Jahresbericht entsteht, wenn ein Jahr zu Ende ist. Ab Januar findest du hier dein Vermögen, die
        wichtigsten Entscheidungen und die Fristen des neuen Jahres.
      </p>
      <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
        Zum Cockpit
      </Link>
    </div>
  );
}

/**
 * Dein Investmentjahr (S-31, O-09 Phase D, Z21 T8): Vermögens-Wasserfall, Kernkennzahlen, wichtige Entscheidungen,
 * erreichte Meilensteine, Lernfortschritt, Fristen und eine Frage. Keine Rangliste, kein Vergleich mit anderen.
 */
export function Jahresbericht({ suche }: { suche: JahresberichtSuche }) {
  const { stand, ladezustand } = useSpiel();
  const [erkl, setErkl] = useState<string | null>(null);
  const jahr = suche.jahr ?? (stand ? neuestesAbschlussJahr(stand) : null);
  const a = useMemo(() => (stand && jahr !== null ? berichtAnsicht(stand, jahr) : null), [stand, jahr]);

  const daraus = useMemo(
    () => (stand && a ? aufloesungAnsicht(stand, weltDerApp(), a.jahr) : null),
    [stand, a],
  );

  // Zählt bis heute, gehört also nur in den neuesten Bericht.
  const blick = useMemo(
    () => (stand && a && a.jahr === neuestesAbschlussJahr(stand) ? augeAnsicht(stand) : null),
    [stand, a],
  );

  if (!stand) {
    return (
      <div className="max-w-4xl">
        <h1 className="mt-0 mb-1 text-3xl">Jahresbericht</h1>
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
      <h1 className="mt-0 mb-1 text-3xl">{a ? `Dein Investmentjahr ${a.jahr}` : 'Jahresbericht'}</h1>
      {!a ? (
        <Leer />
      ) : (
        <>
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
                    to="/spiel/$spielId/jahresbericht"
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
          <div className="mb-8">
            <VermoegensWasserfall
              titel="Vom Anfangs- zum Endvermögen"
              zeilen={a.wasserfall}
              beschreibung={a.beschreibung}
              stufe={2}
            />
          </div>
          <section aria-labelledby="kern-titel" className="mb-8">
            <h2 id="kern-titel" className="mt-0 mb-3 text-xl">
              Die vier Zahlen des Jahres
            </h2>
            <Kernzahlen zeilen={a.kennzahlen} onErklaerung={setErkl} />
          </section>
          <section aria-labelledby="entsch-titel" className="mb-8">
            <h2 id="entsch-titel" className="mt-0 mb-2 text-xl">
              Wichtige Entscheidungen
            </h2>
            {a.entscheidungen.length === 0 ? (
              <p className="m-0 max-w-prose text-muted">
                In diesem Jahr gab es keine großen Entscheidungen. Im Rückblick siehst du alles, was du getan
                hast.
              </p>
            ) : (
              <ol className="m-0 list-none p-0">
                {a.entscheidungen.map((e) => (
                  <li key={e.id} className="border-b border-border-decor py-2">
                    <p className="m-0 font-medium">{e.titel}</p>
                    <p className="m-0 text-sm text-muted">
                      {e.monatText}
                      {e.detail ? `. ${e.detail}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {daraus ? <Aufloesungen a={daraus} /> : null}
          {blick ? <DeinAuge a={blick} /> : null}
          <section aria-labelledby="meilen-titel" className="mb-8">
            <h2 id="meilen-titel" className="mt-0 mb-2 text-xl">
              Meilensteine
            </h2>
            {a.meilensteine.length === 0 ? (
              <p className="m-0 text-muted">In diesem Jahr kam kein neuer Meilenstein dazu.</p>
            ) : (
              <ul className="m-0 list-none p-0">
                {a.meilensteine.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 border-b border-border-decor py-2">
                    <Check aria-hidden size={16} className="shrink-0" />
                    <span className="font-medium">{m.titel}</span>
                    <span className="text-muted">{m.monatText}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 mb-0">
              <Link to="/spiel/$spielId/ziele" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
                Ziele und alle Meilensteine
              </Link>
            </p>
          </section>
          <Lernfortschritt />
          <section aria-labelledby="fristen-titel" className="mb-8">
            <h2 id="fristen-titel" className="mt-0 mb-2 text-xl">
              Fristen im Jahr {a.jahr + 1}
            </h2>
            {a.fristen.length === 0 ? (
              <p className="m-0 max-w-prose text-muted">
                Für das nächste Jahr stehen noch keine Fristen im Kalender.
              </p>
            ) : (
              <ol className="m-0 list-none p-0">
                {a.fristen.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-wrap justify-between gap-x-6 border-b border-border-decor py-2"
                  >
                    <span>{f.titel}</span>
                    <span className="text-muted">{f.monatText}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-2 mb-0">
              <Link to="/spiel/$spielId/kalender" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
                Alle Fristen im Kalender
              </Link>
            </p>
          </section>
          <section
            aria-labelledby="frage-titel"
            className="mb-8 max-w-prose border-l-2 border-border-decor pl-4"
          >
            <h2 id="frage-titel" className="mt-0 mb-1 text-lg">
              Eine Frage zum Mitnehmen
            </h2>
            <p className="m-0">{a.reflexion}</p>
          </section>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/spiel/$spielId/debrief"
              params={{ spielId: SPIEL_ID }}
              search={{ jahr: a.jahr } as never}
              className={a.debrief === 'ABGESCHLOSSEN' ? knopfUmriss : knopfPrimaer}
            >
              {a.debrief === 'ABGESCHLOSSEN' ? 'Rückblick noch einmal ansehen' : 'Rückblick starten'}
            </Link>
            <Link
              to="/spiel/$spielId/jahresabschluss"
              params={{ spielId: SPIEL_ID }}
              search={{ jahr: a.jahr } as never}
              className={knopfUmriss}
            >
              Zum Jahresabschluss
            </Link>
          </div>
          <p role="note" className="mt-8 mb-0 text-sm text-muted">
            Trainingswerkzeug, keine Beratung. Rechtsstand der Spieldaten 30.09.2026.
          </p>
          <ErklaerKarte kennzahlen={a.kennzahlenRecord} start={erkl} onClose={() => setErkl(null)} />
        </>
      )}
    </div>
  );
}
