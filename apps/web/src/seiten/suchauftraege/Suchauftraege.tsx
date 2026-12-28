import { type Spielstand, SUCHAUFTRAEGE_MAX } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useRef } from 'react';
import { knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { type AuftragZeile, auftragZeilen } from './ansicht.ts';

/** S-12 Suchaufträge: Der Markt meldet sich, wenn etwas zu deinen Kriterien passt. */
export function Suchauftraege() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Suchaufträge" laedt={ladezustand === 'laedt'} />;
  return <MitSpiel stand={stand} />;
}

function MitSpiel({ stand }: { stand: Spielstand }) {
  const ueberschrift = useRef<HTMLHeadingElement>(null);
  const zeilen = auftragZeilen(stand, weltDerApp());
  return (
    <div className="max-w-3xl">
      <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
        Zurück zum Markt
      </Link>
      <h1 ref={ueberschrift} tabIndex={-1} className="mt-0 mb-1 text-3xl">
        Suchaufträge
      </h1>
      <p className="mt-0 mb-5 text-muted">
        Du bekommst höchstens eine Nachricht je Monat und Auftrag: wenn etwas Passendes neu ist oder durch
        eine Preissenkung passt.
      </p>
      {zeilen.length === 0 ? (
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch kein Suchauftrag</p>
          <p className="mt-1 mb-4 max-w-prose text-muted">
            Stell im Markt Region, Preis und Rendite ein und speichere die Suche. Danach musst du nicht mehr
            jeden Monat selbst nachsehen.
          </p>
          <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
            Zum Markt
          </Link>
        </div>
      ) : (
        <>
          <ul className="m-0 list-none border-t border-border-control p-0" aria-label="Suchaufträge">
            {zeilen.map((z) => (
              <Zeile key={z.id} z={z} onGeloescht={() => ueberschrift.current?.focus()} />
            ))}
          </ul>
          <p className="mt-4 mb-0 text-muted">
            {zeilen.length < SUCHAUFTRAEGE_MAX
              ? 'Einen weiteren legst du im Markt an: Filter einstellen, dann speichern.'
              : `Mehr als ${SUCHAUFTRAEGE_MAX} gehen nicht. Lösche einen, um einen neuen anzulegen.`}
          </p>
        </>
      )}
    </div>
  );
}

function Zeile({ z, onGeloescht }: { z: AuftragZeile; onGeloescht: () => void }) {
  const fuehreAus = useBefehl();
  const schalter = 'flex min-h-11 w-fit items-center gap-3';
  return (
    <li className="border-b border-border-decor py-4">
      <h2 className="m-0 text-lg">{z.titel}</h2>
      <p className="mt-0.5 mb-1 text-muted">
        {z.pausiert ? 'Pausiert. ' : ''}
        Angelegt im {z.seit}. {z.zuletzt ? `${z.zuletzt} ` : ''}
        {z.treffer === 0 ? (
          'Gerade passt kein Angebot.'
        ) : (
          <Link
            to="/spiel/$spielId/markt"
            params={{ spielId: SPIEL_ID }}
            search={z.suche as never}
            className={textLink}
          >
            {z.treffer === 1
              ? '1 passendes Angebot ansehen'
              : `${formatZahl(z.treffer)} passende Angebote ansehen`}
          </Link>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-x-6">
        <label className={schalter}>
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={!z.pausiert}
            onChange={(e) =>
              fuehreAus({ typ: 'suchauftragAendern', auftragId: z.id, pausiert: !e.target.checked })
            }
          />
          <span>
            Neue Treffer melden<span className="sr-only">: {z.titel}</span>
          </span>
        </label>
        <label className={schalter}>
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={z.haeltAn}
            disabled={z.pausiert}
            onChange={(e) =>
              fuehreAus({ typ: 'suchauftragAendern', auftragId: z.id, haeltAn: e.target.checked })
            }
          />
          <span>
            Bei Treffern anhalten, wenn ich mehrere Monate weiterspiele
            <span className="sr-only">: {z.titel}</span>
          </span>
        </label>
        <button
          type="button"
          className={`${knopfUmriss} text-sm`}
          aria-label={`Löschen: ${z.titel}`}
          onClick={() => {
            if (fuehreAus({ typ: 'suchauftragLoeschen', auftragId: z.id }).ok) onGeloescht();
          }}
        >
          Löschen
        </button>
      </div>
    </li>
  );
}
