/**
 * Angebot (02 §2.3) mit verdeckter Wahrheit (`wahr`) und geschöntem Exposé. Z6 T1 legt nur den Typ für Schema 2 an;
 * der Generator folgt in T4 (dort wird auch `Mangel` ausgearbeitet).
 */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/** Platzhalter (T4): verdeckter Mangel als Code; Texte formuliert die UI. */
export interface Mangel {
  code: string;
}

export type AngebotsKanal = 'PORTAL' | 'MAKLER' | 'OFFMARKET';
export type AngebotsStatus = 'AKTIV' | 'WEGGEKAUFT' | 'ZURUECKGEZOGEN';

export interface Angebot {
  id: string;
  regionId: string;
  objektart: 'ETW';
  kanal: AngebotsKanal;
  eingestellt: MonthIndex;
  preisCent: Cents;
  /** Anzahl Preissenkungen (Verfall nach 02 §2.3). */
  preisschritt: number;
  /** Verdeckt: nur Engines und Aufdeckung lesen das, nie die Projektion (INV-09). */
  wahr: {
    flaecheM2x100: number;
    istMieteCent: Cents;
    marktmieteCent: Cents;
    baujahr: number;
    zustand: 'GUT' | 'MITTEL' | 'SCHLECHT';
    maengel: Mangel[];
    hausgeldCent: Cents;
  };
  expose: { flaecheM2x100: number; istMieteCent: Cents; baujahr: number; textBausteine: string[] };
  verkaeufer: { motiv: 'EILIG' | 'NORMAL' | 'FISHING' | 'ERBE' };
  status: AngebotsStatus;
}
