/**
 * Makro-Zustand (02 §2.1). Startzustand und Pfad: `logik.ts`, Parameter: `parameter.ts`.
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
