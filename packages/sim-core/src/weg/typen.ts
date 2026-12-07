/**
 * WEG (02 §2.10, Z10, Schicht L4): Eigentümergemeinschaft einer ETW mit Miteigentumsanteilen (MEA), Wirtschaftsplan,
 * Rücklage, Beschlüssen und der jährlichen Eigentümerversammlung. Eine WEG je Objekt, erzeugt aus dem Seed.
 */

import type { KostenArt } from '../betriebskosten/typen.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export type NpcProfil = 'SPARSAM' | 'NEUTRAL' | 'SANIERUNGSFREUDIG';

/** `SPIELER` oder die Id eines Miteigentümers (`N1`, `N2` …). */
export type EigentuemerId = string;

export interface WegEinheit {
  eigentuemer: EigentuemerId;
  /** Miteigentumsanteil in bp; alle Einheiten einer WEG ergeben genau 10 000. */
  meaBp: Bp;
}

/** Position des Wirtschaftsplans für die ganze WEG, je Monat. */
export interface PlanPosition {
  id: string;
  art: KostenArt;
  gesamtMonatCent: Cents;
}

export type BeschlussArt = 'SONDERUMLAGE';
export type Stimme = 'ZUSTIMMEN' | 'ABLEHNEN' | 'ENTHALTEN';

/** Beschluss der Eigentümerversammlung. Das Ergebnis bleibt verdeckt, bis die Versammlung stattgefunden hat. */
export interface Beschluss {
  id: string;
  art: BeschlussArt;
  /** Gesamtbetrag der Sonderumlage für die ganze WEG. */
  betragGesamtCent: Cents;
  /** Monat der Versammlung, auf der abgestimmt wird. */
  versammlung: MonthIndex;
  /** Fälligkeit der Sonderumlage (Monat, in dem sie gebucht wird). */
  faelligMonat: MonthIndex;
  /** Stimme des Spielers; ohne Angabe gilt die Standardfolge (keine Stimme). */
  spielerStimme?: Stimme;
  /** Verdeckt bis zur Versammlung (INV-09). */
  ergebnis?: 'ANGENOMMEN' | 'ABGELEHNT';
  /** Anteil der Zustimmung in bp nach Gewicht, verdeckt bis zur Versammlung. */
  zustimmungBp?: Bp;
  /** Die Sonderumlage ist im Fälligkeitsmonat gebucht. */
  gebucht?: boolean;
  /** Z11: Gemeinschaftseigentum, das die Sonderumlage ersetzt (Bauteilplan), und dessen Kosten für die ganze WEG. */
  bauteil?: BauteilTyp;
  massnahmeKostenGesamtCent?: Cents;
}

/** Positionen der WEG-Jahresabrechnung: Plan gegen Ist je Position für die Wohnung des Spielers (12 Monate). */
export interface WegAbrechnungsPosten {
  id: string;
  art: KostenArt;
  planCent: Cents;
  istCent: Cents;
}

export interface WegJahresabrechnung {
  jahr: number;
  posten: WegAbrechnungsPosten[];
}

export interface Weg {
  id: string;
  objektId: string;
  einheiten: WegEinheit[];
  ruecklageCent: Cents;
  ruecklageSollCent: Cents;
  wirtschaftsplan: PlanPosition[];
  beschluesse: Beschluss[];
  /** Verwalter, Qualität nur für spätere Sprints (Z13). */
  npcProfile: Record<EigentuemerId, NpcProfil>;
  /** Quartal (1 bis 4), in dem die jährliche Versammlung stattfindet. */
  versammlungQuartal: 1 | 2 | 3 | 4;
  /** Abrechnungen nach Jahr (Schlüssel `JJJJ`). */
  abrechnungen: Record<string, WegJahresabrechnung>;
}
