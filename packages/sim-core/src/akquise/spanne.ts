import type { Zufall } from '../kern/zufall.ts';

const EINS = 10_000;

/**
 * Schätzspanne um den wahren Wert `t` mit relativer Genauigkeit `g` (bp): Schätzer s = t × (1 + ε), ε gleichverteilt
 * in [−g, g]; Spanne [s / (1 + g), s / (1 − g)]. Sie enthält `t` immer, ihre Mitte ist nicht `t`. Nur für Messwerte wie die
 * Fläche: Bei Mängelkosten verriete eine Spanne um 0, dass nichts da ist (ZR).
 */
export function schaetzSpanne(t: number, gBp: number, z: Zufall, k: number): [number, number] {
  const e = z.ganz(-gBp, gBp, k);
  return [Math.floor((t * (EINS + e)) / (EINS + gBp)), Math.ceil((t * (EINS + e)) / (EINS - gBp))];
}
