/** Suchkriterien in Worten. Eigene Datei, weil Nachrichten (`texte.ts`) und die Seite der Suchaufträge sie brauchen. */
import type { Nachricht, Suchkriterien } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { landName } from '../regionen/laender.ts';

/** „Eigentumswohnungen in Hannover bis 180.000 € ab 4 % Bruttorendite“. */
export function kriterienText(q: Suchkriterien, regionName: string | undefined): string {
  const art =
    q.art === 'ETW' ? 'Eigentumswohnungen' : q.art === 'MFH' ? 'Mehrfamilienhäuser' : 'Wohnungen und Häuser';
  const ort = q.regionId
    ? `in ${regionName ?? 'deiner Region'}`
    : `in ${q.land ? landName(q.land) : 'ganz Deutschland'}`;
  const preis = q.bisPreisCent === undefined ? '' : ` bis ${formatEuro(q.bisPreisCent, { ganz: true })}`;
  const rendite =
    q.abRenditeBp === undefined ? '' : ` ab ${formatProzentAusBp(q.abRenditeBp, 0)} Bruttorendite`;
  return `${art} ${ort}${preis}${rendite}`;
}

/** Die Kriterien stehen in den Parametern der Nachricht (`suchauftrag/engine.ts`). */
export const suchText = (p: Nachricht['params']): string =>
  kriterienText(p as unknown as Suchkriterien, typeof p.regionName === 'string' ? p.regionName : undefined);
