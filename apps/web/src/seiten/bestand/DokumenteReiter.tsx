import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { monatKurz } from '../../spiel/texte.ts';
import { type DokumentGruppe, dokumente } from './dokumente.ts';

/** So viele Zeilen je Gruppe sind sofort zu sehen; ein Haus mit vielen Mietern hat nach Jahren Dutzende. */
const SOFORT = 6;

/** Reiter „Dokumente“: die Akte zum Objekt, nach Anlass geordnet, das Neueste zuerst. */
export function DokumenteReiter({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const gruppen = dokumente(stand, objektId);
  if (gruppen.length === 0)
    return (
      <p className="m-0 max-w-prose text-muted">
        Zu diesem Objekt liegt noch nichts Schriftliches vor. Hier sammeln sich Mietverträge, Abrechnungen und
        Darlehensverträge.
      </p>
    );
  return (
    <div className="grid max-w-3xl gap-8">
      {gruppen.map((g) => (
        <Gruppe key={g.id} g={g} />
      ))}
    </div>
  );
}

function Gruppe({ g }: { g: DokumentGruppe }) {
  const [alle, setAlle] = useState(false);
  const sichtbar = alle ? g.dokumente : g.dokumente.slice(0, SOFORT);
  return (
    <section aria-labelledby={`dok-${g.id}`}>
      <h3 id={`dok-${g.id}`} className="mt-0 mb-1 text-lg">
        {g.titel}
      </h3>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {sichtbar.map((d) => (
          <li
            key={d.id}
            className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-3 border-b border-border-decor py-1.5"
          >
            <span className="tabular text-sm text-muted">{monatKurz(d.monat)}</span>
            <span>
              <Link
                to={d.ziel.pfad as never}
                params={{ spielId: SPIEL_ID, ...d.ziel.params } as never}
                className={textLinkZiel}
              >
                {d.titel}
              </Link>
              <span className="block text-sm text-muted">{d.dazu}</span>
            </span>
          </li>
        ))}
      </ul>
      {g.dokumente.length > SOFORT ? (
        <button
          type="button"
          className={`${knopfUmriss} mt-3`}
          aria-expanded={alle}
          onClick={() => setAlle(!alle)}
        >
          {alle ? 'Weniger anzeigen' : `Alle ${g.dokumente.length} anzeigen`}
        </button>
      ) : null}
    </section>
  );
}
