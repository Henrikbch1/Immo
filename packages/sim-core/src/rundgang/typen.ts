/**
 * Rundgang (ZR, 02 §2.4): 14 feste Stellen, je Stelle ein Zeichen. Gespeichert werden nur Codes; Texte schreibt die Oberfläche,
 * und wo eine Stelle im Plan liegt, berechnet `grundriss/stellen.ts` beim Zeichnen.
 */
import type { MonthIndex } from '../kern/kalender.ts';

export const STELLEN = [
  'UMGEBUNG',
  'FASSADE',
  'DACH',
  'TREPPENHAUS',
  'KELLER',
  'HEIZUNG',
  'SICHERUNGSKASTEN',
  'FENSTER',
  'BAD',
  'KUECHE',
  'WAENDE',
  'AUSSENECKE',
  'BODEN',
  'FLAECHE',
] as const;
export type Stelle = (typeof STELLEN)[number];

export type Station = 'DRAUSSEN' | 'HAUS' | 'WOHNUNG';

export type ZeichenStufe = 'UNAUFFAELLIG' | 'HINWEIS' | 'DEUTLICH';

/** Was du an einer Stelle siehst. Enthält nie einen Mangel oder Betrag: Ein Zeichen kann harmlos sein. */
export interface Blick {
  stufe: ZeichenStufe;
  /** Textvariante ab 0. */
  variante: number;
  /** Nur Heizung: Baujahr vom Typenschild. */
  einbauJahr?: number;
  /** Nur Keller mit Zeichen: Es sitzt an der Wand oder an den Rohren. */
  wo?: 'WAND' | 'ROHRE';
  /** Nach „Genauer hinsehen“: spricht für einen Schaden oder sieht harmlos aus. Stimmt meistens, nicht immer. */
  genauer?: 'SCHADEN' | 'HARMLOS';
}

/** Dein Rundgang durch ein Angebot. */
export interface RundgangWissen {
  /** Monat des Termins, solange er offen ist. */
  offenSeit?: MonthIndex;
  /** true: selbst gegangen. false: nach der Checkliste abgearbeitet. */
  selbst: boolean;
  gesehen: Partial<Record<Stelle, Blick>>;
  angestrichen: Stelle[];
}
