/**
 * Regionalmarkt-Zustand je Referenzregion (02 §2.2). Z6 T1 legt nur den Typ für Schema 2 an; Logik folgt in T3.
 * Statische Werte (Preis, Miete, Lageklasse) stehen in der `Welt`, nicht hier.
 */
import type { Bp } from '../kern/geld.ts';

export type MarktPhase = 'ERHOLUNG' | 'BOOM' | 'UEBERHITZUNG' | 'KORREKTUR' | 'TAL';

export interface RegionZustand {
  /** Preisindex, Basis = Startwert der Welt. */
  preisIdx: number;
  /** Mietindex, Basis = Startwert der Welt. */
  mietIdx: number;
  leerstandBp: Bp;
  phase: MarktPhase;
  angebotsdruckBp: Bp;
}
