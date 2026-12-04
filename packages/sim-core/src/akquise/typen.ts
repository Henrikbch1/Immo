/**
 * Wissen des Spielers über ein Angebot (02 §1.9, §2.4). Z6 T1 legt nur den Typ für Schema 2 an; Aufdeckung folgt
 * in T5 (dort wird auch `Pruefauftrag` ausgearbeitet).
 */
import type { Bp } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export type Merkmal = 'MIKROLAGE' | 'IST_MIETE' | 'WOHNFLAECHE' | 'GEWERKE' | 'FEUCHTE' | 'WEG' | 'GRUNDBUCH';

/** 02 §1.9. */
export type Wissensstand =
  | { stufe: 'UNBEKANNT' }
  | { stufe: 'ANGABE'; quelle: 'EXPOSE' | 'VERKAEUFER' | 'MAKLER' | 'MIETER'; wert: number }
  | { stufe: 'SCHAETZUNG'; spanne: [number, number]; basis: 'REGION' | 'TYP' | 'BESICHTIGUNG' }
  | {
      stufe: 'GEPRUEFT';
      wert: number;
      genauigkeitBp: Bp;
      quelle: 'UNTERLAGE' | 'GUTACHTEN';
      monat: MonthIndex;
    }
  | { stufe: 'AMTLICH'; wert: number; quelle: 'GRUNDBUCH' | 'BEHOERDE' | 'NOTAR'; monat: MonthIndex };

/** Platzhalter (T5): laufende Prüfung mit Beauftragungs- und Fertigmonat. */
export interface Pruefauftrag {
  art: 'BESICHTIGUNG' | 'UNTERLAGEN';
  beauftragt: MonthIndex;
  fertig: MonthIndex;
}

export interface AngebotsWissen {
  merkmale: Partial<Record<Merkmal, Wissensstand>>;
  laufend: Pruefauftrag[];
}
