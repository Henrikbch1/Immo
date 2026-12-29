import {
  type HausBild,
  hausBild,
  type ObjektBild,
  objektBild,
  type PlanAngebot,
  planAuftrag,
} from '@immo/sim-core';
import { GrundrissBereich, HausBereich } from './GrundrissBereich.tsx';

export type Plan = { art: 'ETW'; bild: ObjektBild } | { art: 'MFH'; bild: HausBild };

/**
 * Zeichnung zu einem Angebot, auch nach dem Kauf. Nimmt nur Angaben aus dem Exposé: So sieht das Objekt vorher und nachher gleich
 * aus, und die Zeichnung verrät nichts, was erst eine Prüfung zeigt (INV-09).
 */
export function planAus(seed: string, angebot: PlanAngebot): Plan {
  const p = planAuftrag(seed, angebot);
  return p.art === 'MFH'
    ? { art: 'MFH', bild: hausBild(p.auftrag) }
    : { art: 'ETW', bild: objektBild(p.auftrag) };
}

/** Grundriss einer Eigentumswohnung oder das ganze Mehrfamilienhaus. */
export function PlanAnsicht({
  plan,
  bewohnt,
  erklaeren,
  ebene = 2,
}: {
  plan: Plan;
  /** Ist die Einheit vermietet? Eine Eigentumswohnung hat nur die Nummer 1. */
  bewohnt: (nr: number) => boolean;
  erklaeren: boolean;
  ebene?: 2 | 3;
}) {
  return plan.art === 'MFH' ? (
    <HausBereich bild={plan.bild} bewohnt={bewohnt} erklaeren={erklaeren} ebene={ebene} />
  ) : (
    <GrundrissBereich bild={plan.bild} bewohnt={bewohnt(1)} erklaeren={erklaeren} ebene={ebene} />
  );
}
