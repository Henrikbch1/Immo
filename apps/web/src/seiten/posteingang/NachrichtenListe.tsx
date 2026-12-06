import type { Spielstand } from '@immo/sim-core';
import { useNavigate } from '@tanstack/react-router';
import { type KeyboardEvent, useId, useRef } from 'react';
import { nachrichten, POST_FILTER, type PostFilter } from '../../spiel/auswertung.ts';
import { useAbschlussAnzeige } from '../../spiel/postAnzeige.ts';
import { LEER, REITER } from './ansicht.ts';
import { VirtuelleListe } from './VirtuelleListe.tsx';

export function NachrichtenListe({
  stand,
  filter,
  anzahl,
  aktivId,
}: {
  stand: Spielstand;
  filter: PostFilter;
  anzahl: Record<PostFilter, number>;
  aktivId: string | undefined;
}) {
  const navigate = useNavigate();
  const panelId = useId();
  const reiterRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const waehle = (f: PostFilter, fokus = false) => {
    void navigate({ to: '.', search: { filter: f }, replace: true });
    if (fokus) reiterRefs.current[f]?.focus();
  };
  const beiTaste = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = POST_FILTER.indexOf(filter);
    const n = POST_FILTER.length;
    const ziel =
      e.key === 'ArrowRight'
        ? POST_FILTER[(i + 1) % n]
        : e.key === 'ArrowLeft'
          ? POST_FILTER[(i - 1 + n) % n]
          : e.key === 'Home'
            ? POST_FILTER[0]
            : e.key === 'End'
              ? POST_FILTER[n - 1]
              : undefined;
    if (!ziel) return;
    e.preventDefault();
    waehle(ziel, true);
  };

  const anzeige = useAbschlussAnzeige();
  const liste = nachrichten(stand, filter, anzeige);

  return (
    <section aria-label="Nachrichten">
      <div
        role="tablist"
        aria-label="Filter"
        onKeyDown={beiTaste}
        className="flex flex-wrap border-b border-border-decor"
      >
        {POST_FILTER.map((f) => {
          const aktiv = f === filter;
          return (
            <button
              key={f}
              ref={(el) => {
                reiterRefs.current[f] = el;
              }}
              type="button"
              role="tab"
              id={`${panelId}-${f}`}
              aria-selected={aktiv}
              aria-controls={panelId}
              tabIndex={aktiv ? 0 : -1}
              onClick={() => waehle(f)}
              className={`-mb-px min-h-11 shrink-0 rounded-t-blatt border-x border-t-2 px-3 text-sm whitespace-nowrap ${
                aktiv
                  ? 'border-x-border-decor border-t-primary bg-raised font-medium text-fg'
                  : 'border-transparent text-muted hover:text-fg'
              }`}
              style={aktiv ? { borderBottom: '1px solid var(--bg-raised)' } : undefined}
            >
              {REITER[f]}
              {f === 'offen' ? <span className="tabular"> ({anzahl.offen})</span> : null}
            </button>
          );
        })}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${filter}`}>
        {liste.length === 0 ? (
          <div className="py-6">
            <p className="m-0 font-medium">{LEER[filter]}</p>
            {filter === 'offen' ? (
              <p className="mt-1 mb-0 text-sm text-muted">
                Mit „Weiter“ in der Zeitleiste oder Strg+Enter schließt du den Monat ab.
              </p>
            ) : null}
          </div>
        ) : (
          <VirtuelleListe liste={liste} filter={filter} aktivId={aktivId} anzeige={anzeige} />
        )}
      </div>
    </section>
  );
}
