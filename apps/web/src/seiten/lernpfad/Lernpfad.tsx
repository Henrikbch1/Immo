import { KAPITEL, kernLernziel } from '@immo/content';
import { kapitelAbgeschlossen } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { useLernpfadFortschritt } from '../../lernpfad/fortschritt.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { SzenarioRegister } from '../szenarien/Szenarien.tsx';
import { type KarteAnsicht, lernpfadAnsicht, STATUS_TEXT } from './ansicht.ts';

function Karte({ k }: { k: KarteAnsicht }) {
  const geplant = k.status === 'geplant';
  return (
    <li className="grid gap-x-6 gap-y-1 border-b border-border-decor py-4 erweitert:grid-cols-[4rem_minmax(0,1fr)_12rem]">
      <p className="tabular m-0 font-display text-2xl font-semibold text-muted">{k.id}</p>
      <div>
        <h2 className="m-0 text-xl">
          {geplant ? (
            k.titel
          ) : (
            <Link
              to="/lernpfad/$kapitel"
              params={{ kapitel: k.id }}
              className="text-fg no-underline hover:underline"
            >
              {k.titel}
            </Link>
          )}
        </h2>
        <p className="mt-1 mb-0 max-w-prose text-muted">{k.beschreibung}</p>
        {k.lernziele.length > 0 ? (
          <ul className="mt-2 mb-0 list-none p-0">
            {k.lernziele.map((z) => (
              <li key={z.id}>Lernziel: {z.titel}</li>
            ))}
          </ul>
        ) : null}
        {k.lektionen.length > 0 ? (
          <p className="mt-2 mb-0 text-sm">
            Zum Nachlesen:{' '}
            {k.lektionen.map((l, i) => (
              <span key={l.id}>
                {i > 0 ? ', ' : null}
                <Link to="/lektion/$id" params={{ id: l.id }}>
                  {l.titel}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
        {k.voraussetzung ? <p className="mt-2 mb-0">{k.voraussetzung}</p> : null}
        {k.hinweis ? <p className="mt-2 mb-0 text-muted">{k.hinweis}</p> : null}
      </div>
      <div className="mt-2 erweitert:mt-0 erweitert:text-right">
        <p className="m-0 font-medium">{STATUS_TEXT[k.status]}</p>
        {k.dauer ? <p className="mt-0.5 mb-0 text-sm text-muted">{k.dauer}</p> : null}
        {k.ergebnis ? <p className="mt-0.5 mb-0 text-sm text-muted">Bisher: {k.ergebnis}</p> : null}
        {!geplant ? (
          <Link
            to={k.status === 'geschafft' ? '/lernpfad/$kapitel/ende' : '/lernpfad/$kapitel'}
            params={{ kapitel: k.id }}
            className={`${textLinkZiel} mt-1`}
          >
            {k.status === 'geschafft'
              ? 'Zum Abschluss'
              : k.status === 'laeuft'
                ? 'Zum Kapitel'
                : k.status === 'abgeschlossen'
                  ? 'Noch einmal ansehen'
                  : 'Kapitel ansehen'}
            <span className="sr-only">: {k.titel}</span>
          </Link>
        ) : null}
      </div>
    </li>
  );
}

/** S-33 Lernpfad: die Kapitel als Register mit Status, Lernzielen und Dauer. Gesperrte Kapitel bleiben sichtbar. */
export function Lernpfad() {
  useSeitentitel('Lernpfad');
  const { stand } = useSpiel();
  const f = useLernpfadFortschritt();
  const laufend = stand?.meta.szenario
    ? KAPITEL.find((k) => k.szenario === stand.meta.szenario?.id)
    : undefined;
  // Die Liste kennt das Ergebnis des laufenden Spiels: sind die Ziele erreicht, führt sie zum Abschluss.
  const fertig = Boolean(
    stand && laufend && kapitelAbgeschlossen(stand, laufend.lernziele.map(kernLernziel)),
  );
  const karten = lernpfadAnsicht(KAPITEL, f, laufend?.id ?? null, fertig);
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 text-3xl">Lernpfad</h1>
      <p className="max-w-prose text-lg text-muted">
        Jedes Kapitel ist ein kurzes Spiel mit festem Start und ein bis zwei Lernzielen. Du siehst vorher, was
        du lernst, und danach, ob du es geschafft hast. Eine Musterlösung zeigt einen Weg unter den Annahmen
        des Kapitels.
      </p>
      <ol className="mt-6 list-none border-t border-border-decor p-0" aria-label="Kapitel">
        {karten.map((k) => (
          <Karte key={k.id} k={k} />
        ))}
      </ol>
      <SzenarioRegister />
    </div>
  );
}
