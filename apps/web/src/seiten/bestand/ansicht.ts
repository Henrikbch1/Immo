import type { EinheitStatus, ObjektDetail } from '@immo/sim-core';
import { flaeche } from '../../spiel/texte.ts';
import { EINHEIT_STATUS_TEXT } from '../vermietung/texte.ts';

const NBSP = ' ';

const REIHENFOLGE: readonly EinheitStatus[] = [
  'AKTIV',
  'KUENDIGUNG',
  'RAEUMUNG',
  'AUSZUG',
  'VERTRAG',
  'AUSWAHL',
  'INSERIERT',
  'LEER_HERRICHTUNG',
];

/** Statuszeilen für den Kopf, z. B. „1 Einheit vermietet“ oder „1 Einheit leer, wird hergerichtet“ (AK-S21-3). */
export function statusZeilen(d: Pick<ObjektDetail, 'status'>): string[] {
  return REIHENFOLGE.filter((s) => d.status[s] > 0).map(
    (s) => `${d.status[s]}${NBSP}${d.status[s] === 1 ? 'Einheit' : 'Einheiten'} ${EINHEIT_STATUS_TEXT[s]}`,
  );
}

/** Titel eines Objekts wie im Exposé: Art und Fläche, dann die Region (die Kennung bleibt intern). */
export function objektTitel(
  d: Pick<ObjektDetail, 'einheiten'> & { art?: ObjektDetail['art'] },
  regionName: string,
): string {
  const m2x100 = d.einheiten.reduce((a, e) => a + e.flaecheM2x100, 0);
  if (d.art === 'MFH')
    return `Mehrfamilienhaus mit ${d.einheiten.length} Einheiten und ${flaeche(m2x100)}, ${regionName}`;
  return `Eigentumswohnung mit ${flaeche(m2x100)}, ${regionName}`;
}

const VERMIETET = new Set<EinheitStatus>(['AKTIV', 'KUENDIGUNG', 'VERTRAG']);

/** „3 von 6 Einheiten vermietet“ als Text, nur bei mehr als einer Einheit (Status nie nur über Farbe). */
export function vermietetZeile(d: Pick<ObjektDetail, 'einheiten'>): string | null {
  const n = d.einheiten.length;
  if (n < 2) return null;
  const v = d.einheiten.filter((e) => VERMIETET.has(e.status)).length;
  return `${v}${NBSP}von${NBSP}${n} Einheiten vermietet`;
}

/** Kopfzeile des Objekt-Details: bei einem Haus „3 von 6 Einheiten vermietet“, dazu nur die übrigen Zustände. */
export function kopfZeile(d: Pick<ObjektDetail, 'einheiten' | 'status'>): string {
  const vermietet = vermietetZeile(d);
  const rest = statusZeilen(d);
  if (!vermietet) return rest.join(', ') || 'Keine Einheiten';
  const ohneAktiv = statusZeilen({ status: { ...d.status, AKTIV: 0 } });
  return [vermietet, ...ohneAktiv].join(', ');
}
