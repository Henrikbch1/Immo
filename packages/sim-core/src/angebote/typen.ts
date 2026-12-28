/**
 * Angebot (02 §2.3) mit verdeckter Wahrheit (`wahr`) und geschöntem Exposé. Generator: `logik.ts`, Engine B07:
 * `engine.ts`. Nur `expose`, `preisCent`, `kanal`, `eingestellt`, `preisschritt` und `status` sind für den Spieler
 * sichtbar; `wahr` und `verkaeufer` liest nur der Kern (Aufdeckung, Verhandlung), nie die Projektion (INV-09).
 */
import type { BauteilTyp } from '../gebaeude/typen.ts';
import type { Preisstand } from '../inserate/typen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/** Verdeckte Mängel (02 §2.3, 13 §3.2): Feuchte, großes Gewerk (Heizung, Dach), Sonderumlage, Baulast, Mietrückstand. */
export const MANGEL_CODES = ['FEUCHTE', 'GEWERK', 'SONDERUMLAGE', 'BAULAST', 'MIETRUECKSTAND'] as const;
export type MangelCode = (typeof MANGEL_CODES)[number];

/** Verdeckter Mangel; Texte formuliert die UI. `kostenCent`: Barwert der Behebung bzw. Wertminderung (geht in `wertKern`). */
export interface Mangel {
  code: MangelCode;
  kostenCent: Cents;
  /** Betroffenes Bauteil (ZF): `GEWERK` und `SONDERUMLAGE`. Nach dem Kauf ist genau dieses fällig. Fehlt bei alten Angeboten. */
  bauteil?: BauteilTyp;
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

/** Wahrheit einer Einheit im MFH (Z14). Die Summen stehen im Kopf der `AngebotWahrheit`. */
export interface EinheitWahrheit {
  flaecheM2x100: number;
  /** Ist-Miete netto kalt je Monat; 0 = leer. */
  istMieteCent: Cents;
  /** Marktmiete der Einheit je Monat. */
  marktmieteCent: Cents;
  /** Verdeckt: laufender Mietrückstand des Bestandsmieters (nur bei vermieteter Einheit). */
  rueckstandCent: Cents;
}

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
  /**
   * Nur MFH (Z14): die Einheiten des Hauses. Fläche, Ist-Miete und Marktmiete des Kopfes sind die Summen daraus,
   * `hausgeldCent` sind die laufenden Kosten des ganzen Hauses je Monat (ohne WEG, ohne Rücklage). Fehlt bei einer ETW.
   */
  einheiten?: EinheitWahrheit[];
}

/** Objektart der Wahrheit: mit Einheitenliste ein MFH, sonst eine ETW. */
export function wahrheitArt(w: Pick<AngebotWahrheit, 'einheiten'>): 'ETW' | 'MFH' {
  return w.einheiten === undefined ? 'ETW' : 'MFH';
}

/** Einheit im Exposé (MFH): Fläche und Ist-Miete wie angegeben, vermietet oder leer. */
export interface ExposeEinheit {
  flaecheM2x100: number;
  istMieteCent: Cents;
}

export interface AngebotExpose {
  flaecheM2x100: number;
  istMieteCent: Cents;
  baujahr: number;
  textBausteine: ExposeBaustein[];
  /** Nur MFH: Einheiten- und Mieterliste des Exposés (geschönt wie Fläche und Miete). */
  einheiten?: ExposeEinheit[];
}

export interface Angebot {
  /** Deterministisch: `A-<regionId>-<monat>-<n>`, n ab 1. */
  id: string;
  regionId: string;
  objektart: 'ETW' | 'MFH';
  kanal: AngebotsKanal;
  /** Von wem der Hinweis kam (Kontakt-Id, `netzwerk/`): Angebot ohne Inserat, das nur du siehst. Fehlt bei Marktangeboten. */
  kontaktId?: string;
  eingestellt: MonthIndex;
  preisCent: Cents;
  /** Anzahl Preissenkungen (Verfall nach 02 §2.3). */
  preisschritt: number;
  /** Alle Preise seit dem Einstellen (ZP), der letzte ist `preisCent`. Fehlt, solange der Preis nie gesenkt wurde. */
  preise?: Preisstand[];
  /** Verdeckt: nur Engines und Aufdeckung lesen das, nie die Projektion (INV-09). */
  wahr: AngebotWahrheit;
  expose: AngebotExpose;
  /**
   * Verdeckt wie `wahr`. `aufschlagBp`: Aufschlag auf den Fair-Preis (`wertKern`) bei Einstellung, aus Phase und
   * Motiv (02 §2.3); Grundlage für Verhandlung und Prüfung von INV-17.
   */
  verkaeufer: { motiv: VerkaeuferMotiv; aufschlagBp: Bp };
  /** Das Land kennt keine Baulasten (Bayern, ZL): kein solcher Mangel, die Unterlagen nennen dafür nur das Grundbuch. */
  ohneBaulasten?: true;
  status: AngebotsStatus;
}
