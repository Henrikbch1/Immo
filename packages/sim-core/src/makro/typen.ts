/**
 * Makro-Zustand (02 §2.1). Z6 T1 legt nur den Typ für Schema 2 an; Startzustand, Parameter und Pfad folgen in T2.
 */
import type { Bp } from '../kern/geld.ts';

export interface MakroZustand {
  bauzins10Bp: Bp;
  vpiJahresrateBp: Bp;
  /** Nationaler Preisindex, Basis = Startwert. */
  preisIdxNat: number;
  /** Nationaler Mietindex, Basis = Startwert. */
  mietIdxNat: number;
}
