/**
 * Takt für lange Rechnungen im Hauptthread (Prognose, Szenario-Labor): Der Kern fragt nach jedem Monat, ob er abgeben soll.
 * Abgegeben wird erst, wenn die Zeitscheibe verbraucht ist. Kleine Spielstände rechnen so ohne die Wartezeit vieler
 * `setTimeout`, große blockieren höchstens etwa eine Scheibe und einen Monatsschritt.
 */
const SCHEIBE_MS = 12;

export function zeitscheiben(scheibeMs = SCHEIBE_MS): () => Promise<void> | undefined {
  let beginn = performance.now();
  return () => {
    if (performance.now() - beginn < scheibeMs) return undefined;
    return new Promise<void>((ok) =>
      setTimeout(() => {
        beginn = performance.now();
        ok();
      }, 0),
    );
  };
}
