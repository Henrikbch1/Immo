/** Grundriss, Lageplan und Schnitt zu einem Angebot. Liest nur öffentliche Angaben aus dem Exposé (INV-09). */
import { strom } from '../kern/zufall.ts';
import { erzeugeGrundriss } from './erzeuge.ts';
import { erzeugeLageplan, type Lageplan } from './lageplan.ts';
import { bewerteSchnitt, type Schnitt } from './schnitt.ts';
import type { Grundriss } from './typen.ts';

export interface ObjektBild {
  grundriss: Grundriss;
  lageplan: Lageplan;
  schnitt: Schnitt;
}

export interface ObjektBildAuftrag {
  seed: string;
  /** Kennung des Angebots; dieselbe Wohnung sieht damit nach dem Kauf noch genauso aus. */
  id: string;
  /** In Bremen stehen viele schmale Reihenhäuser. */
  bremen: boolean;
  flaecheM2x100: number;
  baujahr: number;
}

export function objektBild(a: ObjektBildAuftrag): ObjektBild {
  const grundriss = erzeugeGrundriss(
    { flaecheM2x100: a.flaecheM2x100, baujahr: a.baujahr, bremen: a.bremen },
    (...s) => strom(a.seed, 'GRUNDRISS', a.id, ...s),
  );
  return {
    grundriss,
    lageplan: erzeugeLageplan(grundriss, strom(a.seed, 'GRUNDRISS', a.id, 'lageplan')),
    schnitt: bewerteSchnitt(grundriss),
  };
}
