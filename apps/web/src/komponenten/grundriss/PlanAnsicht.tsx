import {
  type AngebotExpose,
  type HausBild,
  hausBild,
  type ObjektBild,
  objektBild,
  START_REGION,
} from '@immo/sim-core';
import { GrundrissBereich, HausBereich } from './GrundrissBereich.tsx';

export type Plan = { art: 'ETW'; bild: ObjektBild } | { art: 'MFH'; bild: HausBild };

/**
 * Zeichnung zu einem Angebot, auch nach dem Kauf. Nimmt nur Angaben aus dem Exposé: So sieht das Objekt vorher und nachher gleich
 * aus, und die Zeichnung verrät nichts, was erst eine Prüfung zeigt (INV-09).
 */
export function planAus(
  seed: string,
  angebot: {
    id: string;
    regionId: string;
    expose: Pick<AngebotExpose, 'flaecheM2x100' | 'baujahr' | 'einheiten'>;
  },
): Plan {
  const { flaecheM2x100, baujahr, einheiten } = angebot.expose;
  const kopf = { seed, id: angebot.id, bremen: angebot.regionId === START_REGION.id, baujahr };
  return einheiten
    ? {
        art: 'MFH',
        bild: hausBild({ ...kopf, flaechenM2x100: einheiten.map((e) => e.flaecheM2x100) }),
      }
    : { art: 'ETW', bild: objektBild({ ...kopf, flaecheM2x100 }) };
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
