/** Lesesicht auf den Makrozustand (02 §2.1). Ohne Makro (alter Stand) gilt der Startzustand. */
import type { Bp } from '../kern/geld.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { makroStart } from './logik.ts';
import { makroParameter } from './parameter.ts';
import type { MakroZustand } from './typen.ts';

function zustand(s: Pick<Spielstand, 'makro'>): MakroZustand {
  return s.makro ?? makroStart(makroParameter());
}

export function aktuellerBauzins(s: Pick<Spielstand, 'makro'>): Bp {
  return zustand(s).bauzins10Bp;
}

/** Nationaler Preisindex, Basis 100,00 = 10 000. */
export function preisIndex(s: Pick<Spielstand, 'makro'>): number {
  return zustand(s).preisIdxNat;
}

/** Nationaler Mietindex, Basis 100,00 = 10 000. */
export function mietIndex(s: Pick<Spielstand, 'makro'>): number {
  return zustand(s).mietIdxNat;
}

/** Verbraucherpreisindex als Niveau (Basis 1 000 000 zum Spielstart); vor Z9 gespeicherte Stände: die Basis. */
export function vpiNiveau(s: Pick<Spielstand, 'makro'>): number {
  return zustand(s).vpiIdx ?? makroParameter().start.vpiIdx;
}
