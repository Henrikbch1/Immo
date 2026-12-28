/** Inserate eines Angebots auf erfundenen Plattformen (Sprint ZP). Abgeleitet, nie im Spielstand. */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/**
 * Orte, an denen inseriert wird. Alle erfunden oder allgemein: ein bundesweites Portal, Kleinanzeigen, der Immobilienteil einer
 * Zeitung und die Seite des Maklers. Keine Daten oder Namen echter Anbieter.
 */
export const PLATTFORMEN = ['KLINGELSCHILD', 'SCHWARZES_BRETT', 'REGIONALZEITUNG', 'MAKLERSEITE'] as const;
export type Plattform = (typeof PLATTFORMEN)[number];

/** Ein Preis und der Monat, ab dem er galt. */
export interface Preisstand {
  ab: MonthIndex;
  preisCent: Cents;
}

export interface Inserat {
  plattform: Plattform;
  /** Monat, den die Plattform als Beginn nennt. Nach dem Löschen und Neueinstellen ist das nicht der echte. */
  seit: MonthIndex;
  /** Preis, den die Plattform zeigt. Kurz nach einer Senkung kann das noch der alte sein. */
  preisCent: Cents;
}
