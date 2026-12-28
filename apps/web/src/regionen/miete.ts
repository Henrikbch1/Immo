/** Klassen der Bestandsmiete für die Kreiskarte (ZL). Reine Aufbereitung, ohne React. */
import { formatEuro } from '@immo/ui';

const NBSP = '\u00a0';
const JE_QM = `${NBSP}je${NBSP}m²`;

/**
 * Klassengrenzen in Cent je m² (Status DESIGN, feste Grenzen statt Quantilen wie bei der Einwohnerdichte). Von 400 Kreisen
 * liegen damit 90, 130, 92, 59 und 29 in den fünf Klassen. Eine Grenze gehört zur oberen Klasse.
 */
export const MIET_GRENZEN = [550, 650, 750, 900] as const; // DESIGN

/** Klasse 0 bis 4 zu einer Miete in Cent je m². */
export function mietklasse(centJeM2: number): 0 | 1 | 2 | 3 | 4 {
  let k = 0;
  for (const g of MIET_GRENZEN) if (centJeM2 >= g) k += 1;
  return k as 0 | 1 | 2 | 3 | 4;
}

export const formatMiete = (centJeM2: number): string => `${formatEuro(centJeM2)}${JE_QM}`;

/** Legendentext je Klasse, z. B. „5,50 € bis unter 6,50 € je m²“. */
export const MIETKLASSEN_TEXT: readonly string[] = [
  `unter ${formatMiete(MIET_GRENZEN[0])}`,
  ...MIET_GRENZEN.slice(1).map((g, i) => `${formatEuro(MIET_GRENZEN[i] ?? 0)} bis unter ${formatMiete(g)}`),
  `ab ${formatMiete(MIET_GRENZEN[3])}`,
];
