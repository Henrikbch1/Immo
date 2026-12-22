/**
 * Fenster im Hauptbuch. Das Journal wächst nur am Ende, und jede Buchung trägt den laufenden Monat: die Monate steigen nie
 * ab (Invariante `journal-monate-aufsteigend`). Auswertungen eines Zeitraums suchen deshalb die Grenzen binär, statt das
 * ganze Journal zu lesen; so bleibt ein Monatsschritt auch nach Jahrzehnten gleich schnell.
 */
import type { MonthIndex } from '../kern/kalender.ts';
import type { Buchung } from '../speichern/spielstand.ts';

/** Index der ersten Buchung ab `monat` (Länge des Journals, wenn es keine gibt). */
export function journalIndexAb(journal: readonly Buchung[], monat: number): number {
  let von = 0;
  let bis = journal.length;
  while (von < bis) {
    const mitte = (von + bis) >>> 1;
    if ((journal[mitte] as Buchung).monat < monat) von = mitte + 1;
    else bis = mitte;
  }
  return von;
}

/** Buchungen von `von` bis `bis` (beide einschließlich), in Buchungsreihenfolge. */
export function buchungenVonBis(
  journal: readonly Buchung[],
  von: MonthIndex | number,
  bis: MonthIndex | number,
): readonly Buchung[] {
  return journal.slice(journalIndexAb(journal, von), journalIndexAb(journal, bis + 1));
}

/** Buchungen eines Monats, in Buchungsreihenfolge. */
export function buchungenImMonat(
  journal: readonly Buchung[],
  monat: MonthIndex | number,
): readonly Buchung[] {
  return buchungenVonBis(journal, monat, monat);
}
