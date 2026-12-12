/**
 * Regionalmarkt-Zustand je Referenzregion (02 §2.2). Statische Werte (Preis, Miete, Lageklasse) stehen in der
 * `Welt`, nicht hier; Niveau je m² = Startwert der Welt × Index ÷ 10 000.
 * Indizes sind Integer mit Basis 10 000 (= Startwert), wie in `makro/logik.ts`; gerundet beim Speichern (ADR 0003).
 */
import type { Bp } from '../kern/geld.ts';

export type MarktPhase = 'ERHOLUNG' | 'BOOM' | 'UEBERHITZUNG' | 'KORREKTUR' | 'TAL';

export interface RegionZustand {
  /** Preisindex, Basis 10 000 = Startwert der Welt. */
  preisIdx: number;
  /** Mietindex, Basis 10 000 = Startwert der Welt. */
  mietIdx: number;
  leerstandBp: Bp;
  phase: MarktPhase;
  angebotsdruckBp: Bp;
  /**
   * Nationaler Preisindex des Vormonats (Basis 10 000). Die Region braucht ΔlnP_nat und kennt den Vormonat
   * der Makro-Engine nicht; ohne dieses Feld wäre β·ΔlnP_nat nicht rechenbar (02 §2.2, Z6 T3).
   */
  natPreisIdxVor: number;
  /** Z17: Monat des letzten Phasenwechsels; fehlt, solange sich die Phase seit dem Start nie geändert hat. */
  phaseSeit?: number;
}
