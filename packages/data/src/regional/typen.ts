/** Gemeinsame Typen fuer die Regionaldaten (Sprint Z4). Geld in Cent, Raten in Basispunkten, keine Floats. */

/** Gebiet mit amtlichem Regionalschluessel: 12 Stellen = Gemeinde, 9 = Gemeindeverband, 5 = Kreis. */
export interface RegionalesGebiet {
  ars: string;
  name: string;
  zuordnung?: string;
}

export type Land = '03' | '04' | '05';
export type SicherheitsStufe = 'A' | 'B' | 'C';

/** Platzhalter fuer ein unbekanntes Beginndatum. Als ISO-Zeichenkette vergleichbar, ohne Date. */
export const GUELTIG_AB_UNBEKANNT = '0001-01-01';
