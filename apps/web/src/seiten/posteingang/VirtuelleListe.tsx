import type { Nachricht } from '@immo/sim-core';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import { useSeitenversatz } from '../../komponenten/seitenversatz.ts';
import { type PostFilter, zeilenMitMonaten } from '../../spiel/auswertung.ts';
import { type AbschlussAnzeige, alsNeu } from '../../spiel/postAnzeige.ts';
import { monatKurz, monatLang, NACHRICHT_TEXTE, statusText } from '../../spiel/texte.ts';
import { statusIcon } from './statusIcon.ts';

/** Virtualisiert (AK-S08-3): auch 200 und mehr Einträge bleiben flüssig. Scrollt mit der Seite. */
export function VirtuelleListe({
  liste,
  filter,
  aktivId,
  anzeige,
}: {
  liste: readonly Nachricht[];
  filter: PostFilter;
  aktivId: string | undefined;
  anzeige: AbschlussAnzeige;
}) {
  const zeilen = zeilenMitMonaten(liste);
  const ref = useRef<HTMLUListElement>(null);
  // Neu gemessen bei jeder Layoutänderung (Hinweise, Meldungen darüber), nicht nur beim ersten Zeichnen.
  const rand = useSeitenversatz(ref);

  const v = useWindowVirtualizer({
    count: zeilen.length,
    estimateSize: (i) => (zeilen[i]?.typ === 'monat' ? 44 : 68),
    overscan: 10,
    scrollMargin: rand,
  });

  return (
    <ul ref={ref} className="relative m-0 list-none p-0" style={{ height: v.getTotalSize() }}>
      {v.getVirtualItems().map((item) => {
        const z = zeilen[item.index];
        if (!z) return null;
        return (
          <li
            key={item.key}
            data-index={item.index}
            ref={v.measureElement}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${item.start - v.options.scrollMargin}px)` }}
          >
            {z.typ === 'monat' ? (
              <h2 className="m-0 border-b border-border-decor pt-4 pb-1 text-base font-semibold text-muted">
                {monatLang(z.monat)}
              </h2>
            ) : (
              <Eintrag
                n={z.nachricht}
                filter={filter}
                aktiv={z.nachricht.id === aktivId}
                neu={alsNeu(z.nachricht, anzeige)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Eintrag({
  n,
  filter,
  aktiv,
  neu,
}: {
  n: Nachricht;
  filter: PostFilter;
  aktiv: boolean;
  neu: boolean;
}) {
  const { Icon, farbe } = statusIcon(n, neu);
  const ungelesen = neu;
  return (
    <NachrichtLink
      nachrichtId={n.id}
      filter={filter}
      aktuell={aktiv}
      className={`flex items-start gap-3 border-b border-l-3 border-b-border-decor py-3 pr-2 pl-2 text-fg no-underline hover:bg-surface ${
        aktiv ? 'border-l-primary bg-surface' : 'border-l-transparent'
      }`}
    >
      <Icon aria-hidden size={18} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${farbe}`} />
      <span className="min-w-0 flex-1">
        <span className={`block ${ungelesen ? 'font-semibold' : ''}`}>
          {NACHRICHT_TEXTE[n.code].titel(n)}
        </span>
        <span className="block text-sm text-muted">
          <span className="sr-only">{monatLang(n.monat)}, </span>
          {statusText(n, neu)}
          {n.frist !== undefined && n.status === 'OFFEN' ? `, Frist ${monatKurz(n.frist)}` : ''}
        </span>
      </span>
    </NachrichtLink>
  );
}
