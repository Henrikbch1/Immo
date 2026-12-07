/**
 * Betriebskosten und Abrechnung (02 §2.9, Z10, Schicht L4): Kostenarten nach § 2 BetrKV, Umlageschlüssel,
 * Prüfkette mit Ergebniscode und die Nebenkostenabrechnung. Texte formuliert die UI; hier stehen nur Codes.
 */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { ParameterId } from '../parameter/parameter.ts';

/** Kostenarten, die in Hausgeld und Abrechnung vorkommen. Umlagefähige Arten tragen eine Nummer des § 2 BetrKV. */
export const KOSTENARTEN = [
  // umlagefähig (Nr. des § 2 BetrKV)
  'GRUNDSTEUER',
  'WASSER',
  'ENTWAESSERUNG',
  'HEIZUNG',
  'WARMWASSER',
  'AUFZUG',
  'MUELL',
  'REINIGUNG',
  'GARTEN',
  'STROM',
  'SCHORNSTEIN',
  'VERSICHERUNG',
  'HAUSWART',
  'ANTENNE',
  'WAESCHE',
  'SONSTIGE',
  // nicht umlagefähig
  'VERWALTUNG',
  'INSTANDHALTUNG',
  'MODERNISIERUNG',
  'ANSCHAFFUNG',
  'RUECKLAGE',
  'SONDERUMLAGE',
  'KONTOFUEHRUNG',
  'VERSAMMLUNG',
  'VERSICHERUNG_NU',
  'CO2_VERMIETER',
  'KABEL_GRUNDGEBUEHR',
  'RAUCHMELDER_MIETE',
  'VERWALTUNGSPAUSCHALE',
  'LEERSTAND',
] as const;
export type KostenArt = (typeof KOSTENARTEN)[number];

/** Nummer im Katalog des § 2 BetrKV (1 bis 17). */
export type BetrkvNr = 1 | 2 | 3 | 4 | 5 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17;

/** Umlageschlüssel (12 §2.3). `MEA` ist der WEG-Schlüssel. */
export type Schluessel = 'FLAECHE' | 'VERBRAUCH' | 'PERSONEN' | 'EINHEIT' | 'MEA';

export type UmlageCode =
  | 'OK'
  | 'NICHT_IN_BETRKV'
  | 'NICHT_VEREINBART'
  | 'SCHLUESSEL_UNZULAESSIG'
  | 'HEIZKOSTEN_REGEL'
  | 'FORMELL';

export interface UmlageErgebnis {
  umlagefaehig: boolean;
  /** Stufe der Prüfkette, an der die Position scheiterte (1 bis 4) oder 5, wenn alle Stufen gelten. */
  stufe: 1 | 2 | 3 | 4 | 5;
  code: UmlageCode;
  /** Parameter, der die Regel trägt (Erklär-Karte Ebene 3). */
  regelRef: ParameterId;
  /** Kürzung des Postens in Basispunkten (Heizkosten, CO₂), nur bei `HEIZKOSTEN_REGEL`. */
  kuerzungBp?: number;
  /** Gründe der Kürzung in der Reihenfolge der Prüfung, nur bei `HEIZKOSTEN_REGEL` (Begründung je Position). */
  kuerzungGruende?: readonly KuerzungGrund[];
}

/** Grund einer Kürzung der Heizkosten: Verbrauch nicht erfasst, Warmwasser nicht getrennt, nicht fernablesbar, CO₂ nicht ausgewiesen. */
export type KuerzungGrund = 'VERBRAUCH' | 'WARMWASSER' | 'FERNABLESUNG' | 'CO2';

export interface KostenPosition {
  id: string;
  art: KostenArt;
  betragCent: Cents;
  schluessel: Schluessel;
  /** Nur Nr. 17: Name der sonstigen Betriebskosten; muss im Vertrag einzeln benannt sein. */
  nr17Name?: string;
  /** Monat der Kosten (für Stichtage); ohne Angabe gilt der Beginn der Periode. */
  monat?: MonthIndex;
}

/** Was der Mietvertrag zu Betriebskosten sagt (`Mietvertrag.betriebskosten`, ohne Angabe: Standard). */
export interface BetriebskostenVereinbarung {
  /** `ALLE`: alle Nummern 1 bis 16 des § 2 BetrKV; sonst nur die genannten. */
  vereinbart: 'ALLE' | readonly BetrkvNr[];
  /** Einzeln benannte Kosten der Nr. 17. */
  sonstigeBenannt: readonly string[];
  /** Vereinbarter Schlüssel für Positionen ohne Verbrauchserfassung; ohne Angabe: Fläche, bei einer ETW auch der WEG-Schlüssel. */
  schluessel?: Schluessel;
}

export interface FormellKontext {
  /** Abrechnungszeitraum in Monaten (höchstens 12). */
  zeitraumMonate: number;
  /** Zugang nach Ablauf der Abrechnungsfrist. */
  fristVerpasst: boolean;
  /** Gesamtkosten, Verteilerschlüssel, Anteilsberechnung und Abzug der Vorauszahlungen sind angegeben. */
  mindestangaben: boolean;
}

export interface PruefKontext {
  periodeBeginn: MonthIndex;
  periodeEnde: MonthIndex;
  /** Verbrauch (Zähler) ist für die Position erfasst; dann ist die Abrechnung nach Verbrauch Pflicht. */
  verbrauchErfasst: boolean;
  fernablesbar: boolean;
  /** Warmwasser wird getrennt erfasst oder rechnerisch getrennt (§ 9 HeizkostenV). */
  warmwasserGetrennt: boolean;
  /** CO₂-Kosten und Vermieteranteil sind in der Abrechnung ausgewiesen. */
  co2Ausgewiesen: boolean;
  /** Vermietete Eigentumswohnung: ohne Vereinbarung gilt auch der Schlüssel der WEG (§ 556a Abs. 3 BGB). */
  wegWohnung?: boolean;
  /** Schlüsselwechsel in dieser Periode (nur zum Verbrauch und vor Periodenbeginn zulässig). */
  schluesselWechsel?: { nach: Schluessel; ab: MonthIndex };
  formell: FormellKontext;
}

export type NkaStatus = 'OFFEN' | 'ERSTELLT' | 'ZUGEGANGEN' | 'FRIST_VERSTRICHEN';

/** `PRUEFEN`: Hausgeld-Übersetzer mit Prüfkette; `EINSZUEINS`: die WEG-Abrechnung wird ungeprüft weitergegeben. */
export type NkaModus = 'PRUEFEN' | 'EINSZUEINS';

export type AbrFehlerKlasse = 'FORMELL' | 'MATERIELL' | 'HKV_CO2' | 'WEG_UEBERNAHME';

export interface AbrFehler {
  klasse: AbrFehlerKlasse;
  positionId?: string;
  /** Betrag, den der Mieter zu viel zahlen sollte (bei formellem Fehler 0). */
  zuVielCent: Cents;
  /** Monat, in dem der Mieter den Fehler bemerkte; ohne Angabe unentdeckt. */
  entdeckt?: MonthIndex;
  /** Bei der Entdeckung erstatteter Betrag: höchstens, was der Mieter tatsächlich zu viel gezahlt hat. */
  erstattetCent?: Cents;
}

export interface NkaPosition {
  id: string;
  art: KostenArt;
  betrkvNr?: number;
  /** Kosten, die der Eigentümer in den Mietmonaten getragen hat. */
  kostenCent: Cents;
  /** Betrag, der dem Mieter in Rechnung gestellt wird (kann zu hoch sein, siehe `fehler`). */
  gefordertCent: Cents;
  /** Betrag, der nach Prüfkette und Kürzung auf den Mieter umlagefähig ist. */
  umlageCent: Cents;
  schluessel: Schluessel;
  ergebnis: UmlageErgebnis;
  /** Position enthält einen materiellen Fehler (zu viel gefordert). */
  fehlerhaft?: true;
}

export interface Nebenkostenabrechnung {
  id: string;
  mvId: string;
  einheitId: string;
  objektId: string;
  jahr: number;
  /** Erster und letzter Mietmonat des Mieters in der Periode. */
  von: MonthIndex;
  bis: MonthIndex;
  status: NkaStatus;
  /** Letzter Monat, in dem der Zugang beim Mieter noch fristwahrend ist. */
  frist: MonthIndex;
  modus?: NkaModus;
  erstelltMonat?: MonthIndex;
  versandMonat?: MonthIndex;
  zugangMonat?: MonthIndex;
  positionen: NkaPosition[];
  /** Gezahlte Vorauszahlungen in den Mietmonaten. */
  vorauszahlungCent: Cents;
  kostenCent: Cents;
  /** Σ umlagefähig (richtig). */
  umlageCent: Cents;
  /** Σ gefordert; Basis der Zahlung des Mieters. */
  gefordertCent: Cents;
  /** Gefordert minus Vorauszahlung; positiv Nachzahlung, negativ Guthaben. Bei Fristablauf ohne Nachforderung. */
  saldoCent: number;
  nachforderungCent: Cents;
  guthabenCent: Cents;
  co2?: { kgJeM2x10: number; stufe: number; vermieterBp: number; kostenCent: Cents; vermieterCent: Cents };
  /** Kosten des Jahres, die der Eigentümer trägt: nicht umlagefähige Positionen, Kürzungen, CO₂-Anteil, Leerstand. */
  eigentuemerCent: Cents;
  /** Kosten der Monate ohne Mieter (INV-36), Teil von `eigentuemerCent`. */
  leerstandCent: Cents;
  /** Saldo ist bereits gebucht (Nachzahlung oder Guthaben, im Monat nach dem Zugang). */
  saldoGebucht?: boolean;
  fehler: AbrFehler[];
  /** Leerstandsmonate (Eigentümer trägt) und Mietmonate im Jahr. */
  mietmonate: number;
  /** Vorauszahlung nach der Abrechnung angepasst (§ 560 Abs. 4). */
  vorauszahlungAngepasst?: boolean;
}
