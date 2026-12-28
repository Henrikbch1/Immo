/** Auswertungen zu den Unterlagen (Z25). Liest nie `wahr`. */
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

/** Stapel, die du selbst gelesen und abgeschlossen hast. */
export function eigeneStapel(s: Pick<Spielstand, 'wissen'>): number {
  return Object.values(s.wissen).filter(
    (w) => w.dokumente?.selbst && !w.dokumente.offen && w.dokumente.gelesen.length > 0,
  ).length;
}

/** Kannst du Unterlagen nach deiner Checkliste abarbeiten? Erst, wenn du ein paar Stapel selbst gelesen hast. */
export function stapelChecklisteBereit(s: Pick<Spielstand, 'wissen'>): boolean {
  return eigeneStapel(s) >= pw('dokument.checkliste.ab');
}
