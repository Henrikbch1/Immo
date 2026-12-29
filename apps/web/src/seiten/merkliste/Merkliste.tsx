import { NOTIZ_MAX, type Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { KleinerPlan } from '../../komponenten/grundriss/KleinerPlan.tsx';
import { knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { mitIds, VERGLEICH_MAX } from '../vergleich/suche.ts';
import { type MerkZeile, merklisteAnsicht } from './ansicht.ts';

/** S-16 Merkliste: gemerkte Angebote mit Status, Preisänderung, Prüfstand und Notiz. */
export function Merkliste() {
  const { stand, ladezustand } = useSpiel();
  const ueberschrift = useRef<HTMLHeadingElement>(null);
  // Ohne eigene Wahl gelten die ersten vier, damit der Vergleich mit einem Klick beginnt.
  const [auswahl, setAuswahl] = useState<readonly string[] | null>(null);
  if (!stand) return <OhneSpiel titel="Merkliste" laedt={ladezustand === 'laedt'} />;
  const zeilen = merklisteAnsicht(stand, weltDerApp());
  const vergleichbar = zeilen.filter((z) => z.status === 'VERFUEGBAR').map((z) => z.angebotId);
  const gewaehlt = (auswahl ?? vergleichbar.slice(0, VERGLEICH_MAX)).filter((id) =>
    vergleichbar.includes(id),
  );
  const wechsle = (id: string) =>
    setAuswahl(gewaehlt.includes(id) ? gewaehlt.filter((x) => x !== id) : [...gewaehlt, id]);
  return (
    <div className="max-w-4xl">
      <h1 ref={ueberschrift} tabIndex={-1} className="mt-0 mb-1 text-3xl outline-none">
        Merkliste
      </h1>
      <p className="mt-0 mb-5 text-muted">Hier stehen die Angebote, die du dir genauer ansehen wolltest.</p>
      {vergleichbar.length > 1 ? (
        <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {gewaehlt.length > 1 ? (
            <Link
              to="/spiel/$spielId/markt/vergleich"
              params={{ spielId: SPIEL_ID }}
              search={mitIds(gewaehlt) as never}
              className={knopfPrimaer}
            >
              {gewaehlt.length} Angebote vergleichen
            </Link>
          ) : null}
          <p className="m-0 text-muted">
            {gewaehlt.length > 1
              ? `Höchstens ${VERGLEICH_MAX}. Die Auswahl änderst du unten am Angebot.`
              : 'Wähle unten mindestens zwei Angebote zum Vergleichen aus.'}
          </p>
        </div>
      ) : null}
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
            <Karte
              key={z.angebotId}
              z={z}
              stand={stand}
              onEntfernt={() => ueberschrift.current?.focus()}
              vergleich={
                vergleichbar.length > 1 && vergleichbar.includes(z.angebotId)
                  ? {
                      an: gewaehlt.includes(z.angebotId),
                      voll: gewaehlt.length >= VERGLEICH_MAX,
                      onWechsel: () => wechsle(z.angebotId),
                    }
                  : null
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Karte({
  z,
  stand,
  onEntfernt,
  vergleich,
}: {
  z: MerkZeile;
  stand: Spielstand;
  onEntfernt: () => void;
  /** Auswahl zum Vergleich; `null`, wenn es nichts zu vergleichen gibt. */
  vergleich: { an: boolean; voll: boolean; onWechsel: () => void } | null;
}) {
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
  const angebot = stand.angebote[z.angebotId];
  return (
    <li className="rounded-blatt border border-border-decor bg-surface p-4">
      <div className="flex gap-4">
        {angebot ? <KleinerPlan seed={stand.meta.seed} angebot={angebot} /> : null}
        <div className="min-w-0 grow">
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
        </div>
      </div>
      {vergleich ? (
        <label className="mt-1 flex min-h-11 w-fit items-center gap-3">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={vergleich.an}
            disabled={!vergleich.an && vergleich.voll}
            onChange={vergleich.onWechsel}
          />
          <span>
            Vergleichen
            <span className="sr-only">: {z.titel}</span>
          </span>
        </label>
      ) : null}
      <div className="mt-3">
        <label htmlFor={`notiz-${z.angebotId}`} className="block text-sm font-medium">
          Notiz
          <span className="sr-only"> zu {z.titel}</span>
        </label>
        <div className="mt-1 flex flex-col gap-2 mittel:flex-row">
          <input
            id={`notiz-${z.angebotId}`}
            type="text"
            value={notiz}
            maxLength={NOTIZ_MAX}
            onChange={(e) => {
              setNotiz(e.target.value);
              setGespeichert(false);
            }}
            className="min-h-11 w-full min-w-0 rounded-bedien mittel:flex-1 border border-border-control bg-raised px-3"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={knopfUmriss}
              aria-label={`Notiz speichern: ${z.titel}`}
              onClick={speichern}
            >
              Notiz speichern
            </button>
            <button
              type="button"
              className={knopfUmriss}
              aria-label={`Entfernen: ${z.titel}`}
              onClick={() => {
                const r = fuehreAus({ typ: 'entmerken', angebotId: z.angebotId });
                if (r.ok) onEntfernt();
              }}
            >
              Entfernen
            </button>
          </div>
        </div>
        <p role="status" className="mt-1 mb-0 min-h-0 text-sm empty:hidden">
          {fehler ?? (gespeichert ? 'Notiz gespeichert.' : '')}
        </p>
      </div>
    </li>
  );
}
