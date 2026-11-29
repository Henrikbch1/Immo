import type { Gebiet } from './gebiete.ts';

export interface DichteHerleitung {
  einwohner: number;
  flaecheQkm: number;
  /** Einwohner je km², auf ganze Zahl gerundet; 0 bei Fläche 0. */
  ergebnis: number;
}

/** Einwohner je km² als Integer (kaufmännisch gerundet). Fläche 0 ergibt 0. */
export function dichteJeQkm(g: Pick<Gebiet, 'einwohner' | 'flaecheHa'>): number {
  if (g.flaecheHa <= 0) return 0;
  // einwohner / (flaecheHa / 100), gerundet mit reiner Integer-Arithmetik
  return Math.floor((g.einwohner * 200 + g.flaecheHa) / (2 * g.flaecheHa));
}

/** Rechenweg-Daten für die Erklär-Karte; Formatierung erfolgt in der Oberfläche. */
export function herleitungDichte(g: Pick<Gebiet, 'einwohner' | 'flaecheHa'>): DichteHerleitung {
  return { einwohner: g.einwohner, flaecheQkm: g.flaecheHa / 100, ergebnis: dichteJeQkm(g) };
}
