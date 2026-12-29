/** Fortschritt der Übungen in der Akademie: die letzten Antworten, die neueste zuletzt. Kein Vergleich mit anderen. */
import { lokalerSpeicher } from '../spiel/lokal.ts';

/** So viele Antworten zählt die Anzeige. */
export const LETZTE = 10;

export function uebungsFortschritt(id: string) {
  const speicher = lokalerSpeicher<{ letzte: boolean[] }>(`immo.uebung.${id}`, { letzte: [] });
  const melde = (...richtig: readonly boolean[]) =>
    speicher.aendere((f) => ({ letzte: [...f.letzte, ...richtig].slice(-LETZTE) }));
  return { speicher, melde };
}

export const { speicher: uebungSpeicher, melde: meldeUebung } = uebungsFortschritt('schnitt');
export const ausweisUebung = uebungsFortschritt('energieausweis');
export const angebotsUebung = uebungsFortschritt('angebote');
export const mieterhoehungsUebung = uebungsFortschritt('mieterhoehung');
export const nebenkostenUebung = uebungsFortschritt('nebenkosten');
export const exposeUebung = uebungsFortschritt('exposes');
