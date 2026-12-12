/**
 * Regime-Kette (02 §2.1): NORMAL, BOOM, STRESS als Markov-Kette im Monatstakt. Ein kategorialer Wurf je Matrixzeile;
 * die Diagonale ist der Rest auf 10 000 bp. Das Regime erscheint nie direkt in der Spieler-Sicht (INV-37).
 */
import type { RegimeParameter } from './parameter.ts';
import type { Regime } from './typen.ts';

const BP = 10_000;

export const REGIME: readonly Regime[] = ['NORMAL', 'BOOM', 'STRESS'];

/** Matrixzeile (bp je Monat) für `r`, geordnet nach `REGIME`. */
export function matrixZeile(r: Regime, p: RegimeParameter): readonly [number, number, number] {
  const q = p.p;
  switch (r) {
    case 'NORMAL':
      return [BP - q.normalBoom - q.normalStress, q.normalBoom, q.normalStress];
    case 'BOOM':
      return [q.boomNormal, BP - q.boomNormal - q.boomStress, q.boomStress];
    case 'STRESS':
      return [q.stressNormal, q.stressBoom, BP - q.stressNormal - q.stressBoom];
  }
}

/** Nächstes Regime aus dem gleichverteilten Wurf `u` in [0, 1). */
export function naechstesRegime(r: Regime, u: number, p: RegimeParameter): Regime {
  const zeile = matrixZeile(r, p);
  const grenze = u * BP;
  let summe = 0;
  for (let i = 0; i < REGIME.length; i++) {
    summe += zeile[i] as number;
    if (grenze < summe) return REGIME[i] as Regime;
  }
  return r;
}
