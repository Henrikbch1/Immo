/**
 * Kurze Sperre nach „Weiter“ (U-11): Ein Doppelklick soll nicht zwei Monate überspringen, denn einen Monat zurück gibt es
 * nicht. Es zählt, wann du geklickt hast (`zeit`, Zeitstempel des Ereignisses), nicht wann der Klick verarbeitet wird: Klicks,
 * während noch gerechnet und gespeichert wird, verfallen ebenso wie die kurz nach dem Ergebnis.
 */
export const WEITER_SPERRE_MS = 300;

export function mitWeiterSperre(weiter: () => void): (zeit?: number) => void {
  let gesperrtBis = 0;
  return (zeit = performance.now()) => {
    if (zeit < gesperrtBis) return;
    gesperrtBis = Number.POSITIVE_INFINITY;
    try {
      weiter();
    } finally {
      // Läuft erst, wenn auch Speichern und Anzeigen fertig sind.
      setTimeout(() => {
        gesperrtBis = performance.now() + WEITER_SPERRE_MS;
      }, 0);
    }
  };
}
