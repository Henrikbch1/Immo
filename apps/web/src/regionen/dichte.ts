/** Dichteklassen für die Kreiskarte (Z4). Reine Aufbereitung, ohne React. */
import { formatZahl } from '@immo/ui';

const NBSP = ' ';

/**
 * Klassengrenzen der Einwohnerdichte in Einwohnern je km² (Status DESIGN, feste Grenzen statt Quantilen,
 * damit die Klassen über Datenstände vergleichbar bleiben). Eine Grenze gehört zur oberen Klasse.
 */
export const DICHTE_GRENZE_LAENDLICH = 100; // DESIGN
export const DICHTE_GRENZE_GERING = 200; // DESIGN
export const DICHTE_GRENZE_MITTEL = 500; // DESIGN
export const DICHTE_GRENZE_STAEDTISCH = 1500; // DESIGN

export const DICHTE_GRENZEN = [
  DICHTE_GRENZE_LAENDLICH,
  DICHTE_GRENZE_GERING,
  DICHTE_GRENZE_MITTEL,
  DICHTE_GRENZE_STAEDTISCH,
] as const;

/** Klasse 0 bis 4 zu einer Dichte in Einwohnern je km². */
export function dichteklasse(dichte: number): 0 | 1 | 2 | 3 | 4 {
  let k = 0;
  for (const g of DICHTE_GRENZEN) if (dichte >= g) k += 1;
  return k as 0 | 1 | 2 | 3 | 4;
}

const einheit = `${NBSP}Einwohner je${NBSP}km²`;

/** Legendentext je Klasse, z. B. „100 bis unter 200 Einwohner je km²“. */
export const DICHTEKLASSEN_TEXT: readonly string[] = [
  `unter ${formatZahl(DICHTE_GRENZE_LAENDLICH)}${einheit}`,
  `${formatZahl(DICHTE_GRENZE_LAENDLICH)} bis unter ${formatZahl(DICHTE_GRENZE_GERING)}${einheit}`,
  `${formatZahl(DICHTE_GRENZE_GERING)} bis unter ${formatZahl(DICHTE_GRENZE_MITTEL)}${einheit}`,
  `${formatZahl(DICHTE_GRENZE_MITTEL)} bis unter ${formatZahl(DICHTE_GRENZE_STAEDTISCH)}${einheit}`,
  `ab ${formatZahl(DICHTE_GRENZE_STAEDTISCH)}${einheit}`,
];

/** Dichte als Text, z. B. „1.234 Einwohner je km²“. */
export function formatDichte(dichte: number): string {
  return `${formatZahl(dichte)}${einheit}`;
}

/** Fläche in Hektar als km² mit zwei Nachkommastellen, z. B. „326,17 km²“. */
export function formatFlaecheQkm(flaecheHa: number): string {
  return `${formatZahl(flaecheHa / 100, 2)}${NBSP}km²`;
}
