import { HISTORISCHE_SZENARIEN } from '@immo/data';
import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { type SzenarioKarte, szenarioKarten } from './ansicht.ts';

function Zeile({ k }: { k: SzenarioKarte }) {
  return (
    <li className="grid gap-x-6 gap-y-1 border-b border-border-decor py-4 erweitert:grid-cols-[7rem_minmax(0,1fr)_12rem]">
      <p className="tabular m-0 font-display text-2xl leading-tight font-semibold text-muted">
        {k.zeitraum.von}
        <span className="block text-base font-normal">bis {k.zeitraum.bis}</span>
      </p>
      <div>
        <h3 className="m-0 text-xl">
          <Link to="/szenarien/$id" params={{ id: k.id }} className="text-fg no-underline hover:underline">
            {k.titel}
          </Link>
        </h3>
        {k.phase ? <p className="mt-1 mb-0 max-w-prose text-muted">{k.phase}</p> : null}
        {k.lernziele.length > 0 ? (
          <ul className="mt-2 mb-0 list-none p-0">
            {k.lernziele.map((z) => (
              <li key={z.id}>Lernziel: {z.titel}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="mt-2 erweitert:mt-0 erweitert:text-right">
        <p className="m-0 font-medium">
          {k.laeuft ? 'Läuft' : k.startbar.startbar ? 'Startbereit' : 'Noch nicht spielbar'}
        </p>
        <p className="mt-0.5 mb-0 text-sm text-muted">
          {k.startbar.startbar ? k.datenstand : k.startbar.grund}
        </p>
        <Link to="/szenarien/$id" params={{ id: k.id }} className={`${textLinkZiel} mt-1`}>
          {k.laeuft ? 'Zum Szenario' : 'Szenario ansehen'}
          <span className="sr-only">: {k.titel}</span>
        </Link>
      </div>
    </li>
  );
}

/** Register der historischen Szenarien (Z19 T6); im Lernpfad unter den Kapiteln und als eigene Seite. */
export function SzenarioRegister({ ebene = 2 }: { ebene?: 1 | 2 }) {
  const { stand } = useSpiel();
  const karten = szenarioKarten(HISTORISCHE_SZENARIEN, weltDerApp(), stand?.meta.szenario?.id ?? null);
  const Titel = ebene === 1 ? 'h1' : 'h2';
  return (
    <section aria-labelledby="historisch" className={ebene === 1 ? '' : 'mt-10'}>
      <Titel id="historisch" className={ebene === 1 ? 'mt-0 text-3xl' : 'mt-0 text-2xl'}>
        Historische Szenarien
      </Titel>
      <p className="max-w-prose text-muted">
        Du spielst einen echten Zeitraum nach: Bauzins, Preise, Mieten und Inflation folgen Monat für Monat
        den Reihen der Bundesbank. Was danach kam, siehst du erst, wenn du dort ankommst.
      </p>
      <ol className="mt-4 list-none border-t border-border-decor p-0" aria-label="Historische Szenarien">
        {karten.map((k) => (
          <Zeile key={k.id} k={k} />
        ))}
      </ol>
    </section>
  );
}

export function Szenarien() {
  useSeitentitel('Historische Szenarien');
  return (
    <div className="max-w-4xl">
      <SzenarioRegister ebene={1} />
    </div>
  );
}
