/** Zustand des Jahresabschlusses und des Debriefs (03 §3.7, S-36, Z12). Nur Zahlen, Codes und dein Vorsatz im Wortlaut. */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/** Vermögensstand am Jahresende, damit der Jahresbericht ohne Rückblick auf alte Zustände rechnet (Tilgung und Cashflow stehen im Journal). */
export interface Schnappschuss {
  monat: MonthIndex;
  /** Girokonto plus Mitte des Marktwertbands minus Restschulden (wie `nettovermoegen`). */
  vermoegenCent: Cents;
  giroCent: Cents;
  marktwertCent: Cents;
  restschuldCent: Cents;
  /** Anzahl Objekte im Bestand. */
  objekte: number;
}

export type DebriefStatus = 'OFFEN' | 'UEBERSPRUNGEN' | 'ABGESCHLOSSEN';

export interface JahresabschlussZustand {
  jahr: number;
  /** Monat, in dem der Abschluss bereit war (Januar des Folgejahres). */
  bereitMonat: MonthIndex;
  /** Stand am Ende des Jahres (Dezember, Schritt A15). */
  schnappschuss: Schnappschuss;
  debrief: DebriefStatus;
  /** Zuletzt gezeigte Karte (0 bis 4) für „später fortsetzen“. */
  karte: number;
  /** Dein Vorsatz fürs nächste Jahr (Freitext, höchstens 200 Zeichen). */
  vorsatz?: string;
  vorsatzMonat?: MonthIndex;
}
