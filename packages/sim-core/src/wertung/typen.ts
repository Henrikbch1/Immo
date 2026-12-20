/** Zustand der Wertung im Spielstand (02 §2.18 `ziele`, Z21): Meilensteine und gewählte Ziele mit Verlauf. */
import type { MonthIndex } from '../kern/kalender.ts';

export const MEILENSTEIN_IDS = [
  'M1',
  'M2',
  'M3',
  'M4',
  'M5',
  'M6',
  'M7',
  'M8',
  'M9',
  'M10',
  'M12',
  'M14',
  'M15',
] as const;
export type MeilensteinId = (typeof MEILENSTEIN_IDS)[number];

/** Vorlagen der Ziele (01 §9): Geldziele mit Zieldatum und Lernziele ohne Datum. */
export type ZielArt = 'CASHFLOW_MONAT' | 'NETTOVERMOEGEN' | 'DAVON_LEBEN' | 'PRUEFUNGEN' | 'STRESSTEST';

export interface Ziel {
  /** Z1, Z2, … (fortlaufend, nie wiederverwendet). */
  id: string;
  art: ZielArt;
  /** Zielwert: Cent (Cashflow je Monat, Nettovermögen) oder Anzahl (Prüfungen); bei DAVON_LEBEN und STRESSTEST 0. */
  wert: number;
  /** Zieldatum (Monat einschließlich); fehlt bei Lernzielen. */
  bis?: MonthIndex;
  gesetzt: MonthIndex;
  /** Aufgegeben oder ersetzt: das Ziel bleibt im Verlauf sichtbar. */
  beendet?: MonthIndex;
  /** Ausgang, sobald er feststeht (Schritt A16): erreicht oder zum Zieldatum verfehlt. Eine Änderung öffnet das Ziel wieder. */
  ausgang?: { status: 'ERREICHT' | 'VERFEHLT'; monat: MonthIndex };
}

export interface ZielAenderung {
  monat: MonthIndex;
  zielId: string;
  art: 'GESETZT' | 'GEAENDERT' | 'AUFGEGEBEN' | 'ERREICHT' | 'VERFEHLT';
  /** Vorher (nur GEAENDERT). */
  alt?: { wert: number; bis?: MonthIndex };
}

export interface WertungZustand {
  /** Erster Monat, in dem der Meilenstein erreicht war. */
  meilensteine: Partial<Record<MeilensteinId, MonthIndex>>;
  ziele?: Ziel[];
  zielVerlauf?: ZielAenderung[];
}
