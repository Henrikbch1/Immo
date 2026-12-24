/** Fortschritt der Übung „Schnitt erkennen“: die letzten Antworten, die neueste zuletzt. Kein Vergleich mit anderen. */
import { lokalerSpeicher } from '../spiel/lokal.ts';

/** So viele Antworten zählt die Anzeige. */
export const LETZTE = 10;

export const uebungSpeicher = lokalerSpeicher<{ letzte: boolean[] }>('immo.uebung.schnitt', { letzte: [] });

export function meldeUebung(richtig: boolean) {
  uebungSpeicher.aendere((f) => ({ letzte: [...f.letzte, richtig].slice(-LETZTE) }));
}
