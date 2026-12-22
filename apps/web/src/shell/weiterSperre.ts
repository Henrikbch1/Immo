/**
 * Kurze Sperre nach „Weiter“ (U-11): Ein Doppelklick soll nicht zwei Monate überspringen, denn einen Monat zurück gibt es
 * nicht. Es zählt, wann du geklickt hast (`zeit`, Zeitstempel des Ereignisses), nicht wann der Klick verarbeitet wird: Klicks,
 * während noch gerechnet und gespeichert wird, verfallen immer. Danach verfällt nur noch der zweite Klick eines Doppelklicks
 * (`detail` ab 2, so meldet ihn der Browser); wer bewusst einzeln klickt oder tippt, wartet nicht.
 */
export const WEITER_SPERRE_MS = 250;

export interface Klick {
  zeit: number;
  /** `MouseEvent.detail`: 1 einzeln, 2 Doppelklick, 0 Tastatur. */
  detail: number;
}

export function mitWeiterSperre(weiter: () => void): (klick: Klick) => void {
  let fertigUm = 0;
  return ({ zeit, detail }) => {
    if (zeit < fertigUm + (detail >= 2 ? WEITER_SPERRE_MS : 0)) return;
    fertigUm = Number.POSITIVE_INFINITY;
    try {
      weiter();
    } finally {
      // Läuft erst, wenn auch Speichern und Anzeigen fertig sind.
      setTimeout(() => {
        fertigUm = performance.now();
      }, 0);
    }
  };
}
