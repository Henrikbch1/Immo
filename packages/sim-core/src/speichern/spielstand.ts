/**
 * Spielstand: bewusst kleine Teilmenge von GameState (02 §1.2). Nur Integer, Codes und Parameter;
 * Texte formuliert die UI. Der Zustand wird nie verändert, jeder Schritt liefert ein neues Objekt.
 * Schema 2 (Z6): Markt (Makro, Regionen, Angebote, Wissen) und Einstellungen; ältere Stände über `migriere`.
 */
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { Befehl } from '../befehle/befehle.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { hashString } from '../kern/zufall.ts';
import type { MakroZustand } from '../makro/typen.ts';
import type { RegionZustand } from '../region/typen.ts';
import type { Beschaeftigung, Haushalt, StartprofilId } from '../spieler/startprofile.ts';

export const SCHEMA_VERSION = 2;

/** Hilfestufe der Oberfläche (03 §0.5): 1 Lernmodus, 2 Standard, 3 Profi. Einstellung, keine Fachzahl. */
export type Hilfestufe = 1 | 2 | 3;
export const HILFESTUFE_VORGABE: Hilfestufe = 2;

/** BESICHTIGUNG, UNTERLAGEN: Kosten der Ankaufsprüfung (02 §2.4), gebucht bei Beauftragung. */
export type BuchungsArt = 'START' | 'GEHALT' | 'LEBENSHALTUNG' | 'KORREKTUR' | 'BESICHTIGUNG' | 'UNTERLAGEN';

export interface Buchung {
  monat: MonthIndex;
  art: BuchungsArt;
  /** Vorzeichenbehaftet: + Zufluss, − Abfluss. */
  betragCent: number;
  saldoNachCent: number;
  /** Nur LEBENSHALTUNG: Betrag kam aus dem GESCHÄTZT-Parameter des Profils (LR-51). Sonst weggelassen. */
  geschaetzt?: true;
}

export type NachrichtCode =
  | 'WILLKOMMEN'
  | 'ERBE_ETW_FOLGT'
  | 'MONATSABSCHLUSS'
  | 'NEUES_JAHR'
  | 'KONTO_NEGATIV'
  /** Ergebnis eines Prüfschritts (Parameter siehe `akquise/aufdeckung.ts` `ergebnisParams`). */
  | 'BESICHTIGUNG_ERGEBNIS'
  | 'UNTERLAGEN_ERGEBNIS'
  /** Angebot während laufender Prüfung weggekauft oder zurückgezogen; Kosten bleiben. */
  | 'ANGEBOT_NICHT_VERFUEGBAR';

export type NachrichtStatus = 'INFO' | 'OFFEN' | 'ENTSCHIEDEN' | 'VERFALLEN';

export interface Nachricht {
  id: string;
  code: NachrichtCode;
  monat: MonthIndex;
  params: Record<string, number | string>;
  gelesen: boolean;
  /** Offene Nachricht mit `stoppt` hält „Weiter“ an, bis sie entschieden ist. */
  stoppt: boolean;
  frist?: MonthIndex;
  optionen?: string[];
  gewaehlt?: string;
  status: NachrichtStatus;
}

export interface MonatsAbschluss {
  monat: MonthIndex;
  einnahmenCent: number;
  /** Positiv angegeben. */
  ausgabenCent: number;
  /** Monatsergebnis: Einnahmen − Ausgaben. */
  saldoCent: number;
  /** Girokonto am Monatsende. */
  kontostandCent: number;
}

export interface Spieler {
  profilId: StartprofilId;
  haushalt: Haushalt;
  erwachsene: number;
  beschaeftigung: Beschaeftigung;
  /** Netto je Monat; bei schwankendem Einkommen der Durchschnitt. */
  nettoMonatCent: number;
  /** ± Schwankungsbreite des Nettos (0 = fest), eingefroren beim Spielstart. */
  nettoSchwankungBp: number;
  lebenshaltungMonatCent: number;
  /** Lebenshaltung stammt noch aus dem GESCHÄTZT-Parameter des Profils (nicht selbst angepasst). */
  lebenshaltungGeschaetzt: boolean;
  /** Referenzregion (`@immo/data` `referenzregionen`, z. B. 'R01'). Maßgeblich, auch bei Regionen mit mehreren Gebieten. */
  regionId: string;
  /**
   * ARS auf der Ebene, auf der die Referenzregion ihr (erstes) Gebiet definiert: 5 Stellen für kreisfreie
   * Städte und ganze Kreise (z. B. Bremen '04011'), 12 Stellen für kreisangehörige Gemeinden (z. B.
   * Hannover '032410001001'). `referenzregionFuer(regionArs)` führt damit immer auf `regionId`.
   */
  regionArs: string;
  regionName: string;
  alter: number;
}

export interface Spielstand {
  meta: {
    schemaVersion: typeof SCHEMA_VERSION;
    rulesVersion: string;
    /** Hex-String, kommt von außen (kein Zufall im Kern). */
    seed: string;
    profilId: StartprofilId;
    modus: 'FREI';
    startMonat: MonthIndex;
    /**
     * `Welt.hash` der statischen Regionaldaten, mit denen das Spiel läuft. `null`: noch an keine Welt gebunden
     * (aus Schema 1 migriert oder ohne Welt gestartet); die erste Markt-Engine bindet es.
     */
    weltHash: string | null;
  };
  uhr: { monat: MonthIndex; befehlNr: number };
  spieler: Spieler;
  konten: { giroCent: number };
  journal: Buchung[];
  posteingang: Record<string, Nachricht>;
  historie: MonatsAbschluss[];
  befehlslog: Befehl[];
  /** Makro-Zustand (02 §2.1). `null`: Markt noch nicht gestartet (Schema 1 oder vor der Makro-Engine, Z6 T2). */
  makro: MakroZustand | null;
  /** Dynamischer Zustand je Referenzregion (Schlüssel `RegionStatisch.id`); leer = Markt noch nicht gestartet. */
  regionen: Record<string, RegionZustand>;
  /** Angebote nach `Angebot.id`, inklusive verdeckter Wahrheit. */
  angebote: Record<string, Angebot>;
  /** Spielerwissen je Angebot (Schlüssel `Angebot.id`). */
  wissen: Record<string, AngebotsWissen>;
  einstellungen: { hilfestufe: Hilfestufe };
}

/** Gesamt-Hash des Spielstands (kanonische Serialisierung + SHA-256, 02 §1.10 `hash`). */
export function spielstandHash(stand: Spielstand): string {
  return pruefsumme(stand);
}

/** Offene Nachrichten, die „Weiter“ anhalten (02 §1.5 Stoppbedingungen). */
export function offeneEntscheidungen(stand: Spielstand): Nachricht[] {
  return Object.keys(stand.posteingang)
    .sort()
    .map((id) => stand.posteingang[id] as Nachricht)
    .filter((n) => n.stoppt && n.status === 'OFFEN');
}

/** Seed (Hex) als 32-Bit-Zahl für `zufall.ts`. */
export function seedZahl(seed: string): number {
  if (!/^[0-9a-f]+$/i.test(seed)) throw new RangeError(`Seed muss hexadezimal sein: ${seed}`);
  return hashString(seed.toLowerCase());
}
