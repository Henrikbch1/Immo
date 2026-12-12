/**
 * Korrelierte Innovationen (02 §2.1): ε = L·z mit L = chol(Σ_corr). Nur `+ − × ÷` und die IEEE-genaue Wurzel,
 * daher auf allen Engines bitgleich. Reihenfolge der Variablen: Bauzins, Inflation, Preis, Miete.
 */
import type { RegimeParameter } from './parameter.ts';

export type Matrix = ReadonlyArray<readonly number[]>;

const BP = 10_000;

/** Σ_corr aus den drei Paarkorrelationen (bp von 1); alle anderen Paare sind unkorreliert. */
export function korrelationsMatrix(c: RegimeParameter['corr']): Matrix {
  const zv = c.zinsVpi / BP;
  const zp = c.zinsPreis / BP;
  const vm = c.vpiMiete / BP;
  return [
    [1, zv, zp, 0],
    [zv, 1, 0, vm],
    [zp, 0, 1, 0],
    [0, vm, 0, 1],
  ];
}

/** Untere Dreiecksmatrix L mit L·Lᵀ = Σ (Cholesky-Banachiewicz). Wirft bei nicht positiv definiter Matrix. */
export function cholesky(sigma: Matrix): Matrix {
  const n = sigma.length;
  const l: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = 0;
      for (let k = 0; k < j; k++) s += (l[i]?.[k] ?? 0) * (l[j]?.[k] ?? 0);
      const zeile = l[i] as number[];
      if (i === j) {
        const d = (sigma[i]?.[i] ?? 0) - s;
        if (!(d > 0)) throw new RangeError('Korrelationsmatrix nicht positiv definit');
        zeile[j] = Math.sqrt(d);
      } else {
        zeile[j] = ((sigma[i]?.[j] ?? 0) - s) / (l[j]?.[j] ?? 1);
      }
    }
  }
  return l;
}

/** ε = L·z. */
export function korrelierteInnovationen(z: readonly number[], l: Matrix): readonly number[] {
  return l.map((zeile) => zeile.reduce((a, x, j) => a + x * (z[j] ?? 0), 0));
}
