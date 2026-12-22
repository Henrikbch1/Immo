import type { Einstufung } from '@immo/sim-core';
import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import { BEWERTUNG_TEXT, OHNE_URTEIL, STUFE_TEXT } from './texte.ts';

const ICON = { GUT: CircleCheck, ACHTUNG: TriangleAlert, KRITISCH: CircleAlert } as const;
const FARBE = { GUT: 'text-positive', ACHTUNG: 'text-warning', KRITISCH: 'text-critical' } as const;

/** Bewertung einer Linse (AK-S20-3): Icon, Stufe als Wort und der Grund als Satz; Farbe ist nur Zugabe. */
export function BewertungsZelle({ b }: { b: Einstufung }) {
  if (OHNE_URTEIL.has(b.code)) return <span className="block text-sm">{BEWERTUNG_TEXT[b.code]}</span>;
  const Icon = ICON[b.stufe];
  return (
    <span className="flex items-start gap-2">
      <Icon aria-hidden size={18} className={`mt-0.5 shrink-0 ${FARBE[b.stufe]}`} />
      <span>
        <span className="block font-medium">{STUFE_TEXT[b.stufe]}</span>
        <span className="block text-sm text-muted">{BEWERTUNG_TEXT[b.code] ?? b.code}</span>
      </span>
    </span>
  );
}
