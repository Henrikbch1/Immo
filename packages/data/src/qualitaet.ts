import type { KaskadenErgebnis } from './kaskade.ts';

export interface Qualitaet {
  gemessen: number;
  geschaetzt: number;
  fehlt: number;
  gesamt: number;
  /** Anteil geschaetzter Kennzahlen an allen vorhandenen (gemessen + geschaetzt) in Basispunkten, ganzzahlig abgerundet. */
  anteilGeschaetztBp: number;
  text: string;
}

export function qualitaetsindikator(ergebnisse: readonly KaskadenErgebnis[]): Qualitaet {
  const gemessen = ergebnisse.filter((e) => e.art === 'gemessen').length;
  const geschaetzt = ergebnisse.filter((e) => e.art === 'geschaetzt').length;
  const fehlt = ergebnisse.length - gemessen - geschaetzt;
  const vorhanden = gemessen + geschaetzt;
  const anteilGeschaetztBp = vorhanden === 0 ? 0 : Math.floor((geschaetzt * 10_000) / vorhanden);
  return {
    gemessen,
    geschaetzt,
    fehlt,
    gesamt: ergebnisse.length,
    anteilGeschaetztBp,
    text: `${gemessen} von ${ergebnisse.length} Kennzahlen gemessen`,
  };
}
