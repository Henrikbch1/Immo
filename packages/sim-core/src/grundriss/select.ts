/** Grundriss, Lageplan und Schnitt zu einem Angebot. Liest nur öffentliche Angaben aus dem Exposé (INV-09). */
import type { AngebotExpose } from '../angebote/typen.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { START_REGION } from '../spieler/startprofile.ts';
import { erzeugeGrundriss, type GrundrissZufall } from './erzeuge.ts';
import { erzeugeHaus, type Hausplan, type HausWohnung, hausUmriss } from './haus.ts';
import { erzeugeLageplan, type Lageplan } from './lageplan.ts';
import { bewerteSchnitt, type Schnitt } from './schnitt.ts';
import type { Grundriss } from './typen.ts';

export interface ObjektBild {
  grundriss: Grundriss;
  lageplan: Lageplan;
  schnitt: Schnitt;
  /** Die Küche gehört zur Wohnung und steht auch dann noch da, wenn sie leer ist. */
  einbaukueche: boolean;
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
    einbaukueche: hatEinbaukueche(a, 'kueche'),
  };
}

function hatEinbaukueche(a: { seed: string; id: string }, ...schluessel: (string | number)[]): boolean {
  return strom(a.seed, 'GRUNDRISS', a.id, ...schluessel).ganz(0, 9_999) < pw('grundriss.einbaukueche.anteil');
}

/** Was die Zeichnung vom Angebot braucht: nur öffentliche Angaben aus dem Exposé (INV-09). */
export interface PlanAngebot {
  id: string;
  regionId: string;
  expose: Pick<AngebotExpose, 'flaecheM2x100' | 'baujahr' | 'einheiten'>;
}

/** Auftrag für `objektBild` (Wohnung) oder `hausBild` (Mehrfamilienhaus), vor und nach dem Kauf derselbe. */
export function planAuftrag(
  seed: string,
  a: PlanAngebot,
): { art: 'ETW'; auftrag: ObjektBildAuftrag } | { art: 'MFH'; auftrag: HausBildAuftrag } {
  const { flaecheM2x100, baujahr, einheiten } = a.expose;
  const kopf = { seed, id: a.id, bremen: a.regionId === START_REGION.id, baujahr };
  return einheiten
    ? { art: 'MFH', auftrag: { ...kopf, flaechenM2x100: einheiten.map((e) => e.flaecheM2x100) } }
    : { art: 'ETW', auftrag: { ...kopf, flaecheM2x100 } };
}

// Ein Plan kostet 10 bis 20 ms, die Vermietung fragt je Seite mehrmals. Das Exposé eines Angebots ändert sich nie.
const schnittSpeicher = new WeakMap<object, { schluessel: string; schnitte: readonly Schnitt[] }>();

/** Bewertung des Schnitts je Einheit, in der Reihenfolge der Einheiten (eine Eigentumswohnung hat eine). */
export function schnitteZu(seed: string, a: PlanAngebot): readonly Schnitt[] {
  const schluessel = `${seed}|${a.id}|${a.regionId}`;
  const da = schnittSpeicher.get(a.expose);
  if (da?.schluessel === schluessel) return da.schnitte;
  const p = planAuftrag(seed, a);
  const schnitte =
    p.art === 'MFH' ? hausBild(p.auftrag).wohnungen.map((w) => w.schnitt) : [objektBild(p.auftrag).schnitt];
  schnittSpeicher.set(a.expose, { schluessel, schnitte });
  return schnitte;
}

export interface HausBildWohnung extends HausWohnung {
  schnitt: Schnitt;
  einbaukueche: boolean;
}

/** Anstrich der Fassade: Nummer einer von sechs Farben (die Oberfläche ordnet sie zu). */
export const FASSADEN = 6;

export interface HausBild extends Omit<Hausplan, 'wohnungen'> {
  wohnungen: HausBildWohnung[];
  /** Außenkanten des Hauses in denselben Achsen wie die Grundrisse. */
  umriss: [number, number][];
  lageplan: Lageplan;
  fassade: number;
}

export interface HausBildAuftrag extends Omit<ObjektBildAuftrag, 'flaecheM2x100'> {
  /** Flächen laut Exposé in der Reihenfolge der Einheiten. */
  flaechenM2x100: readonly number[];
}

/** Ein ganzes Mehrfamilienhaus: alle Wohnungen, Fassade und Lageplan. */
export function hausBild(a: HausBildAuftrag): HausBild {
  const zufall: GrundrissZufall = (...s) => strom(a.seed, 'GRUNDRISS', a.id, ...s);
  const h = erzeugeHaus(a, zufall);
  const umriss = hausUmriss(h);
  const erste = h.wohnungen[0] as HausWohnung;
  // Übereinander liegende Wohnungen teilen sich den Plan, also auch die Bewertung.
  const schnitte = new Map<Grundriss['raeume'], Schnitt>();
  const schnittVon = (g: Grundriss): Schnitt => {
    const da = schnitte.get(g.raeume) ?? bewerteSchnitt(g);
    schnitte.set(g.raeume, da);
    return da;
  };
  return {
    ...h,
    umriss,
    lageplan: erzeugeLageplan(erste.grundriss, zufall('lageplan'), umriss),
    fassade: zufall('fassade').ganz(0, FASSADEN - 1),
    wohnungen: h.wohnungen.map((w) => ({
      ...w,
      schnitt: schnittVon(w.grundriss),
      einbaukueche: hatEinbaukueche(a, 'kueche', w.nr),
    })),
  };
}
