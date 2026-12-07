/**
 * Dienstleister-Engine (02 §2.7): A03 bucht das Honorar der beauftragten Verwalter je Objekt (nie umlagefähig, ohne
 * `betrkvNr`). Die Wirkung auf AP steht im B08 der Spieler-Engine, die Fehlerminderung in `betriebskosten/`, das
 * Mahnwesen in `vermietung/mieteingang.ts`.
 */
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { honorarMonatCent } from './logik.ts';

function honorarA03(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  for (const objektId of Object.keys(s.zeit.delegiert).sort()) {
    const d = s.zeit.delegiert[objektId];
    if (!d || !s.objekte[objektId] || monat <= d.beginn) continue;
    const betrag = honorarMonatCent(s, objektId, d.rolle);
    if (betrag > 0) ctx.buche({ art: 'VERWALTER_HONORAR', betragCent: -betrag, objektId });
  }
}

export const dienstleisterEngine: Engine = {
  id: 'dienstleister',
  schritte: [{ id: 'A03', lauf: honorarA03 }],
};
