/** Suchaufträge (03 S-12, Sprint ZP): Der Markt meldet sich, wenn ein Angebot zu deinen Kriterien passt. */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { WeltLand } from '../welt/typen.ts';

/** Alles, was gesetzt ist, muss zutreffen. Gerechnet wird nur mit dem Exposé. */
export interface Suchkriterien {
  /** Eine Region oder ein ganzes Land, nie beides. Ohne Angabe überall. */
  regionId?: string;
  land?: WeltLand;
  art?: 'ETW' | 'MFH';
  bisPreisCent?: Cents;
  /** Mindest-Bruttorendite nach Exposé in Basispunkten. */
  abRenditeBp?: number;
}

export interface Suchauftrag {
  id: string;
  seit: MonthIndex;
  kriterien: Suchkriterien;
  /** Meldet sich gerade nicht. */
  pausiert?: true;
  /** Treffer beenden „Weiter“ über mehrere Monate, ohne eine Entscheidung zu verlangen. */
  haeltAn?: true;
}
