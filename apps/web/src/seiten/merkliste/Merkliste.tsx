import { NOTIZ_MAX } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../Cockpit.tsx';
import { type MerkZeile, merklisteAnsicht } from './ansicht.ts';

/** S-16 Merkliste: gemerkte Angebote mit Status, Preisänderung, Prüfstand und Notiz. */
export function Merkliste() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Merkliste" laedt={ladezustand === 'laedt'} />;
  const zeilen = merklisteAnsicht(stand, weltDerApp());
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Merkliste</h1>
      <p className="mt-0 mb-5 text-muted">Hier stehen die Angebote, die du dir genauer ansehen wolltest.</p>
      {zeilen.length === 0 ? (
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch nichts gemerkt</p>
          <p className="mt-1 mb-3 text-muted">Merke Angebote mit dem Stern, um sie hier zu sammeln.</p>
          <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
            Zum Markt
          </Link>
        </div>
      ) : (
        <ul aria-label="Gemerkte Angebote" className="m-0 list-none space-y-3 p-0">
          {zeilen.map((z) => (
            <Karte key={z.angebotId} z={z} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Karte({ z }: { z: MerkZeile }) {
  const fuehreAus = useBefehl();
  const [notiz, setNotiz] = useState(z.notiz);
  const [fehler, setFehler] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);
  const params = { spielId: SPIEL_ID, angebotId: z.angebotId } as { spielId: string };
  const speichern = () => {
    const r = fuehreAus({ typ: 'merkNotiz', angebotId: z.angebotId, text: notiz });
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
    setGespeichert(r.ok);
  };
  return (
    <li className="rounded-blatt border border-border-decor bg-surface p-4">
      <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4">
        <Link
          to="/spiel/$spielId/markt/$angebotId"
          params={params}
          className={`${textLink} text-lg font-semibold`}
        >
          {z.titel}
        </Link>
        <span className="tabular font-display text-xl font-semibold">{euro(z.preisCent, true)}</span>
      </p>
      <p className="mt-1 mb-0 font-medium">Status: {z.statusText}</p>
      {z.hinweis ? <p className="mt-1 mb-0">{z.hinweis}</p> : null}
      <p className="tabular mt-1 mb-0">{z.preisText}</p>
      <p className="mt-1 mb-0 text-sm text-muted">
        {z.gemerktText} {z.pruefText}
      </p>
      <div className="mt-3">
        <label htmlFor={`notiz-${z.angebotId}`} className="block text-sm font-medium">
          Notiz
        </label>
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            id={`notiz-${z.angebotId}`}
            type="text"
            value={notiz}
            maxLength={NOTIZ_MAX}
            onChange={(e) => {
              setNotiz(e.target.value);
              setGespeichert(false);
            }}
            className="min-h-11 min-w-0 flex-1 rounded-bedien border border-border-control bg-raised px-3"
          />
          <button type="button" className={knopfUmriss} onClick={speichern}>
            Notiz speichern
          </button>
          <button
            type="button"
            className={knopfUmriss}
            onClick={() => fuehreAus({ typ: 'entmerken', angebotId: z.angebotId })}
          >
            Entfernen
          </button>
        </div>
        <p role="status" className="mt-1 mb-0 min-h-0 text-sm empty:hidden">
          {fehler ?? (gespeichert ? 'Notiz gespeichert.' : '')}
        </p>
      </div>
    </li>
  );
}
