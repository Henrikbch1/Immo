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
export function objektTitel(d: Pick<ObjektDetail, 'einheiten'>, regionName: string): string {
  const m2x100 = d.einheiten.reduce((a, e) => a + e.flaecheM2x100, 0);
  return `Eigentumswohnung mit ${flaeche(m2x100)}, ${regionName}`;
}
