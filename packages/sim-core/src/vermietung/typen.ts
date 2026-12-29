/**
 * Vermietung (02 §2.8, Z8): Einheit-Automat, Bewerber mit verdeckten Merkmalen, Mietvertrag. Ab Z9 kommen Kündigung,
 * Räumung und Auszug dazu (`EinheitStatus` wird dann erweitert). `latent` liest nur der Kern (Zahlungswurf,
 * Prüfung); die Projektion `bewerberSicht` gibt es nie heraus (INV-09).
 */
import type { Wissensstand } from '../akquise/typen.ts';
import type { BetriebskostenVereinbarung } from '../betriebskosten/typen.ts';
import type { UmlageVerfahren, WirksameUmlage } from '../gebaeude/umlage559.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export type EinheitStatus =
  | 'LEER_HERRICHTUNG'
  /** Du wohnst selbst darin (Z29 T4). Kein Leerstand, keine Miete. */
  | 'SELBST'
  | 'INSERIERT'
  | 'AUSWAHL'
  | 'VERTRAG'
  | 'AKTIV'
  | 'KUENDIGUNG'
  | 'RAEUMUNG'
  /** Übergang im selben Monatsschritt: die Einheit ist danach `LEER_HERRICHTUNG` (Kaution abgerechnet). */
  | 'AUSZUG';

/** Eskalation bei Zahlungsverzug (02 §2.8): erst Mahnung, dann Abmahnung, Kündigung, Räumung. Keine Eigenmacht. */
export type EskalationsStufe = 'KEINE' | 'MAHNUNG' | 'ABMAHNUNG' | 'KUENDIGUNG' | 'RAEUMUNG';

/** Ursache eines Ausfalls; verdeckt (INV-09), beeinflusst Stundung und Ausgang der Kündigung. */
export type AusfallUrsache = 'UNFAEHIG' | 'UNWILLIG';

export const BEWERBER_PRUEFUNGEN = ['GEHALT', 'SCHUFA', 'VORVERMIETER'] as const;
export type BewerberPruefung = (typeof BEWERBER_PRUEFUNGEN)[number];

export type Vermarktungskanal = 'SELBST' | 'MAKLER';

export interface Einheit {
  id: string;
  objektId: string;
  flaecheM2x100: number;
  /** Baujahr des Objekts (für die Ausnahme „Neubau“ der Mietpreisbremse). */
  baujahr: number;
  status: EinheitStatus;
  /** Monat des letzten Statuswechsels. */
  seit: MonthIndex;
  inserat?: {
    kaltmieteCent: Cents;
    kanal: Vermarktungskanal;
    ab: MonthIndex;
    /** Bewertung des Grundrisses beim Schalten (Z28 T5). Inserate aus älteren Spielständen haben sie nicht. */
    schnittPunkte?: number;
    /** Staffel oder Index (Z29); fehlt bei einem Standardvertrag. */
    mietart?: MietartWahl;
  };
  /** Erste Vermietung nach umfassender Modernisierung (Ausnahme der Mietpreisbremse, gesetzt von Z11). */
  ersteVermietungNachModernisierung?: boolean;
  /** Miete des Vormieters, falls höher als die Grenze (Ausnahme der Mietpreisbremse). Z9: beim Auszug gesetzt. */
  vormieteCent?: Cents;
  bewerberIds: string[];
  mvId?: string;
}

/** Vereinbarte Art der Miete, wenn es kein Standardvertrag ist: Staffel mit gleichem Betrag je Jahr oder Index. */
export type MietartWahl = { art: 'STAFFEL'; schrittCent: number; jahre: number } | { art: 'INDEX' };

export interface BewerberSichtbar {
  /** Code, Text formuliert die UI. */
  beruf: 'ANGESTELLT' | 'BEAMTER' | 'SELBSTSTAENDIG' | 'RENTNER' | 'STUDENT' | 'ARBEITSSUCHEND';
  haushalt: 'SINGLE' | 'PAAR' | 'FAMILIE';
  /** Angabe des Bewerbers (Parteivortrag), Netto je Monat. */
  angabenEinkommenCent: Cents;
  einzug: MonthIndex;
}

export interface BewerberLatent {
  zahlungsneigungBp: Bp;
  zahlungsfaehigkeitBp: Bp;
  quelle: 'ARBEIT' | 'AMT' | 'FIRMA';
}

export interface LaufendePruefung {
  art: BewerberPruefung;
  fertig: MonthIndex;
}

export interface Bewerber {
  id: string;
  einheitId: string;
  eingang: MonthIndex;
  sichtbar: BewerberSichtbar;
  /** Verdeckt (INV-09). */
  latent: BewerberLatent;
  wissen: Partial<Record<BewerberPruefung, Wissensstand>>;
  laufend: LaufendePruefung[];
}

/** Mieter eines Vertrags: sichtbare Angaben und verdeckte Merkmale (Z8: wie der Bewerber, aus dem er wurde). */
export interface Mieter {
  id: string;
  sichtbar: BewerberSichtbar;
  latent: BewerberLatent;
}

export interface Mietvertrag {
  id: string;
  einheitId: string;
  mieterId: string;
  art: 'STANDARD' | 'STAFFEL' | 'INDEX';
  kaltmieteCent: Cents;
  bkVorauszahlungCent: Cents;
  kautionCent: Cents;
  beginn: MonthIndex;
  unter: 'REGULAER' | 'VERZUG' | 'STUNDUNG' | 'MINDERUNG';
  rueckstandCent: Cents;
  /** Eskalationsstufe (Z9); ohne Angabe `KEINE`. */
  stufe?: EskalationsStufe;
  /** Monat, in dem die aktuelle Stufe begann. */
  stufeSeit?: MonthIndex;
  /** Stundung als Ratenplan: Zusatzrate je Monat bis `bis` (exklusiv). */
  stundung?: { zusatzrateCent: Cents; bis: MonthIndex };
  /** Wer gekündigt hat und wann die Einheit geräumt oder zurückgegeben wird (Monat des Auszugs). */
  kuendigung?: { durch: 'MIETER' | 'EIGENTUEMER'; auszug: MonthIndex };
  /** Minderung der Miete in Basispunkten der Kaltmiete (Mangel, ab Z11 durch Ereignisse). */
  minderungBp?: Bp;
  /** Monat des Auszugs; gesetzt, wenn der Vertrag beendet ist (Miethistorie). */
  ende?: MonthIndex;
  /** Monat, ab dem die letzte Mieterhöhung wirkte (Sperrfristen, 02 §2.8). Ohne Angabe: noch nie erhöht. */
  letzteErhoehung?: MonthIndex;
  /** Kaltmiete je Zeitraum, nur nach der ersten Erhöhung geführt (für „Miete vor drei Jahren“). */
  historie?: Array<{ ab: MonthIndex; kaltmieteCent: Cents }>;
  /** Vereinbarte Staffeln (Art `STAFFEL`): Kaltmiete ab Monat; B06 setzt die Stufe. */
  staffel?: Array<{ ab: MonthIndex; kaltmieteCent: Cents }>;
  /** Laufende Mieterhöhung (Z9). */
  vormerkung?: Mieterhoehung;
  /** Z10: Vereinbarung zu Betriebskosten; ohne Angabe gilt `STANDARD_VEREINBARUNG` (Nr. 1 bis 16, keine Nr. 17). */
  betriebskosten?: BetriebskostenVereinbarung;
  /** Z10: Anpassung der Betriebskostenvorauszahlung nach einer Abrechnung (§ 560 Abs. 4), wirksam ab dem Monat. */
  bkAnpassung?: { betragCent: Cents; wirksamAb: MonthIndex };
  /** Indexmiete (§ 557b): VPI-Niveau bei Vertragsbeginn oder bei der letzten Indexanpassung (Basis wie `makro.vpiIdx`). */
  indexBasis?: number;
  /** Wirksame Modernisierungsumlagen (Kappung in sechs Jahren, Sperre nach § 559c). */
  umlagen559?: WirksameUmlage[];
}

export type ErhoehungsGrundlage = 'VERGLEICHSMIETE_558' | 'INDEX_557B' | 'MODERNISIERUNG_559';
export type ErhoehungsStand = 'VORGEMERKT' | 'ZUGESTIMMT' | 'ABGELEHNT' | 'KLAGE';

/** Mieterhöhung im Ablauf: vorgemerkt, nach dem Monatswechsel versandt, dann zugestimmt, abgelehnt oder in der Klage. */
export interface Mieterhoehung {
  betragCent: Cents;
  grundlage: ErhoehungsGrundlage;
  stand: ErhoehungsStand;
  versandMonat: MonthIndex;
  wirksamAb: MonthIndex;
  /** Ende der Klage auf Zustimmung (Monat der Entscheidung). */
  klageEnde?: MonthIndex;
  /** Indexanpassung: VPI-Niveau, auf dem die Erklärung beruht (neue `indexBasis` ab Wirksamkeit). */
  vpiIdx?: number;
  /** Modernisierungsumlage (§ 559): Projekt und Verfahren, aus denen die Erhöhung stammt. */
  umlage?: { projektId: string; verfahren: UmlageVerfahren; erhoehungCent: Cents };
}

/** Sicht auf einen Bewerber ohne `latent` (INV-09). */
export interface BewerberSicht {
  id: string;
  einheitId: string;
  eingang: MonthIndex;
  sichtbar: BewerberSichtbar;
  wissen: Partial<Record<BewerberPruefung, Wissensstand>>;
  laufend: readonly LaufendePruefung[];
  /** Verhältnis der Angabe zum Einkommen, das die Miete verlangt (Miete zu Einkommen), in Basispunkten. */
  mietbelastungBp: Bp;
}

export type MietRegel = 'MIETPREISBREMSE' | 'KEINE' | 'UNGEPRUEFT';

export interface Mietgrenze {
  /** Ortsübliche Vergleichsmiete der Einheit je Monat (Vereinfachung: Marktmiete der Region, GESCHÄTZT). */
  vergleichsmieteCent: Cents;
  grenzeCent: Cents | null;
  regel: MietRegel;
  /** Stichtag der Regel (ISO-Datum) oder Hinweis, warum keine Grenze gilt. */
  stand: string;
  /** Grund, warum die Bremse für diese Einheit nicht greift. */
  ausnahme?: 'NEUBAU' | 'VORMIETE' | 'MODERNISIERUNG';
  /** Rechtsgrundlage der Regel (Anzeige und Erklär-Karte), wenn die Regel aus dem Auflöser kommt. */
  quelle?: string;
  /** Konfliktfeld der Regel (02 §2.14), z. B. strittiges Datum der Verordnung. */
  konflikt?: string;
  /** Erster Monat ohne die Bremse, wenn die Regel befristet ist. */
  gueltigBis?: MonthIndex;
}
