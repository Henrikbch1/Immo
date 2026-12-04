/** Bestand des Spielers (Z7: nur das gekaufte Objekt; Einheiten, Miete und Hausgeld folgen in Z8). */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export interface Objekt {
  id: string;
  dealId: string;
  angebotId: string;
  regionId: string;
  kaufpreisCent: Cents;
  knkCent: Cents;
  /** Nutzen-Lasten-Wechsel: ab diesem Monat gehört dir die Wohnung. */
  nlw: MonthIndex;
  darlehenIds: string[];
}
