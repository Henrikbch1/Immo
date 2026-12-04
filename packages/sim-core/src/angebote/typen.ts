/**
 * Angebot (02 §2.3) mit verdeckter Wahrheit (`wahr`) und geschöntem Exposé. Generator: `logik.ts`, Engine B07:
 * `engine.ts`. Nur `expose`, `preisCent`, `kanal`, `eingestellt`, `preisschritt` und `status` sind für den Spieler
 * sichtbar; `wahr` und `verkaeufer` liest nur der Kern (Aufdeckung, Verhandlung), nie die Projektion (INV-09).
 */
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/** Verdeckte Mängel (02 §2.3, 13 §3.2): Feuchte, großes Gewerk (Heizung, Dach), Sonderumlage, Baulast, Mietrückstand. */
export const MANGEL_CODES = ['FEUCHTE', 'GEWERK', 'SONDERUMLAGE', 'BAULAST', 'MIETRUECKSTAND'] as const;
export type MangelCode = (typeof MANGEL_CODES)[number];

/** Verdeckter Mangel; Texte formuliert die UI. `kostenCent`: Barwert der Behebung bzw. Wertminderung (geht in `wertKern`). */
export interface Mangel {
  code: MangelCode;
  kostenCent: Cents;
}

export type AngebotsKanal = 'PORTAL' | 'MAKLER' | 'OFFMARKET';
export type AngebotsStatus = 'AKTIV' | 'WEGGEKAUFT' | 'ZURUECKGEZOGEN';
export type Zustand = 'GUT' | 'MITTEL' | 'SCHLECHT';
export type VerkaeuferMotiv = 'EILIG' | 'NORMAL' | 'FISHING' | 'ERBE';

/** Textbausteine des Exposés als Codes (Texte in der UI). Geschönte Exposés behaupten mehr, als stimmt. */
export const EXPOSE_BAUSTEINE = [
  'ZUSTAND_GEPFLEGT',
  'ZUSTAND_SOLIDE',
  'ZUSTAND_RENOVIERUNG',
  'LAGE_BELIEBT',
  'RUECKLAGE_SOLIDE',
  'MIETE_STEIGERBAR',
] as const;
export type ExposeBaustein = (typeof EXPOSE_BAUSTEINE)[number];

export interface AngebotWahrheit {
  flaecheM2x100: number;
  /** Ist-Miete netto kalt je Monat. */
  istMieteCent: Cents;
  /** Marktmiete des Objekts je Monat (Region × anteilige Mikrolage × Zustand). */
  marktmieteCent: Cents;
  baujahr: number;
  zustand: Zustand;
  maengel: Mangel[];
  /** Hausgeld je Monat (gesamt, umlagefähig und nicht umlagefähig). */
  hausgeldCent: Cents;
  /** Mikrolage relativ zur Region, 10 000 = Durchschnitt (f_mikro in 02 §2.3/§2.16; Merkmal MIKROLAGE in T5). */
  mikrolageBp: Bp;
}

export interface AngebotExpose {
  flaecheM2x100: number;
  istMieteCent: Cents;
  baujahr: number;
  textBausteine: ExposeBaustein[];
}

export interface Angebot {
  /** Deterministisch: `A-<regionId>-<monat>-<n>`, n ab 1. */
  id: string;
  regionId: string;
  objektart: 'ETW';
  kanal: AngebotsKanal;
  eingestellt: MonthIndex;
  preisCent: Cents;
  /** Anzahl Preissenkungen (Verfall nach 02 §2.3). */
  preisschritt: number;
  /** Verdeckt: nur Engines und Aufdeckung lesen das, nie die Projektion (INV-09). */
  wahr: AngebotWahrheit;
  expose: AngebotExpose;
  /**
   * Verdeckt wie `wahr`. `aufschlagBp`: Aufschlag auf den Fair-Preis (`wertKern`) bei Einstellung, aus Phase und
   * Motiv (02 §2.3); Grundlage für Verhandlung und Prüfung von INV-17.
   */
  verkaeufer: { motiv: VerkaeuferMotiv; aufschlagBp: Bp };
  status: AngebotsStatus;
}
