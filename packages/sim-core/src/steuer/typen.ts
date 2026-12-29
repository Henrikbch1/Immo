/** Typen der Steuer-Engine (02 §2.13, Z12). Geld in Cent, Sätze in Basispunkten. */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { BuchungsArt } from '../speichern/spielstand.ts';

export type TarifJahrgang = 'DE-2026';
export const TARIF_JAHRGANG: TarifJahrgang = 'DE-2026';

/**
 * Variante A rechnet mit einem Grenzsteuersatz auf das Ergebnis, `TARIF` mit dem Einkommensteuertarif § 32a auf das
 * übrige Einkommen und das Ergebnis zusammen. Beide ohne Solidaritätszuschlag und Kirchensteuer.
 */
export type Variante = 'A_GRENZSTEUERSATZ' | 'TARIF';

/** Hinweise, die jede Steuerzahl mitträgt (Text in der Oberfläche, `03` §5.4). */
export type SteuerHinweis =
  | 'VEREINFACHUNG_OHNE_SOLI'
  | 'VEREINFACHUNG_OHNE_BRUTTO_NETTO'
  | 'VEREINFACHUNG_OHNE_VERLUSTVORTRAG'
  | 'VEREINFACHUNG_GRENZSTEUERSATZ'
  | 'VEREINFACHUNG_SPLITTING_PAAR'
  | 'VEREINFACHUNG_OHNE_UST'
  | 'VEREINFACHUNG_ZEITANTEIL'
  | 'VEREINFACHUNG_KAUFNEBENKOSTEN'
  | 'VEREINFACHUNG_AUFTEILUNG_REFERENZ'
  | 'VEREINFACHUNG_FENSTER_NLW'
  | 'VEREINFACHUNG_RUECKLAGE';

/** Steuerliche Einordnung einer Buchungsart (`klassen.ts`). */
export type SteuerKlasse = 'EINNAHME' | 'WK_SOFORT' | 'ERHALTUNG' | 'ANSCHAFFUNG' | 'NICHT_SOFORT' | 'NIE';

export type { BuchungsArt, Cents, MonthIndex };

/** Steuerliche Eingaben des Spielers (Spielerprofil, `spieler.steuer`). */
export interface SpielerSteuer {
  variante: Variante;
  /** Grenzsteuersatz der Variante A in Basispunkten (Korridor `tax.est.grenzsteuersatz.min` bis `.max`). */
  grenzsteuersatzBp: number;
  /** Übriges zu versteuerndes Einkommen je Jahr, ohne Vermietung. Im Spiel: dein Jahresnetto (Vereinfachung). */
  zveUebrigJahrCent: number;
}

/** Vertragliche Kaufpreisaufteilung je Objekt (`kaufpreisaufteilungSetzen`); fehlt der Eintrag, gilt die Referenz. */
export interface ObjektSteuer {
  bodenanteilBp: number;
  gesetztMonat: MonthIndex;
}

/** Ergebnis aus Vermietung und Verpachtung eines Objekts in einem Jahr (Anlage V, vereinfacht). */
export interface ObjektErgebnis {
  objektId: string;
  einnahmenCent: Cents;
  /** Sofort abziehbare Werbungskosten (ohne die zu Herstellungskosten umgebuchte Erhaltung), positiv. */
  werbungskostenCent: Cents;
  /** Davon Erhaltungsaufwand (Instandhaltung, Modernisierung, Sonderumlage, abzüglich Förderung). */
  erhaltungCent: Cents;
  afaCent: Cents;
  /** Einnahmen − Werbungskosten − AfA. */
  ergebnisCent: Cents;
  /** Summe je Buchungsart, Werbungskosten und Erhaltung als positive Kosten, Einnahmen mit Vorzeichen. */
  posten: Partial<Record<BuchungsArt, number>>;
  /** Nur für die Brücke zum Cashflow: Tilgung und Rücklagenzuführung des Jahres (positiv), kein Aufwand. */
  tilgungCent: Cents;
  ruecklageCent: Cents;
  /** Erhaltung des Fensters, die in diesem Jahr zu Herstellungskosten wurde (mindert die Werbungskosten nicht). */
  herstellungCent: Cents;
  /** Bemessungsgrundlage und Satz der AfA, für die Erklär-Karte. */
  afaBasisCent: Cents;
  afaSatzBp: number;
  afaMonate: number;
  /** Monate, in denen du selbst dort gewohnt hast, und die Kosten daraus, die deshalb nicht zählen (Z29 T4). */
  selbstgenutzt?: { monate: number; kostenCent: Cents };
  quelleAufteilung: 'REFERENZ' | 'VERTRAG';
}

export type SteuerjahrStatus = 'ERKLAERUNG_OFFEN' | 'ERKLAERT' | 'GESCHAETZT' | 'BESCHEID';

/** Eingefrorene Eingaben eines Steuerjahres: Spätere Änderungen am Profil berühren abgeschlossene Jahre nicht. */
export interface SteuerEingabe {
  variante: Variante;
  grenzsteuersatzBp: number;
  zveUebrigCent: number;
  /** Paar: Zusammenveranlagung mit Splitting (§ 32a Abs. 5 EStG), nur im Tarif. Fehlt bei Jahren vor Z16 und bei Singles. */
  splitting?: boolean;
}

/** Steuerjahr nach dem Jahresende: Stand zur Erklärung, danach mit Bescheid. */
export interface Steuerjahr {
  jahr: number;
  status: SteuerjahrStatus;
  eingabe: SteuerEingabe;
  /** Frist der Abgabe (Monat des Folgejahres). */
  frist: MonthIndex;
  /** Ergebnis je Objekt zum Zeitpunkt der Erklärung. */
  objekte: ObjektErgebnis[];
  summeVvCent: Cents;
  /** Steuerwirkung des Ergebnisses laut letztem Bescheid (positiv Nachzahlung); vor dem Bescheid die Vorschau. */
  wirkungCent: Cents;
  abgegebenMonat?: MonthIndex;
  /** Anzahl der bisher festgesetzten Bescheide (Folgenummer für die Id). */
  bescheidNr: number;
}

export type BescheidArt = 'ERST' | 'SCHAETZUNG' | 'AENDERUNG';

/** Ein Bescheid, auch ein geplanter: Er wirkt im Monat `monat`, vorher steht er als Termin im Kalender. */
export interface Bescheid {
  id: string;
  jahr: number;
  art: BescheidArt;
  /** Monat, in dem der Bescheid ankommt und die Zahlung gebucht wird. */
  monat: MonthIndex;
  /** Steuerwirkung des Jahres nach diesem Bescheid. */
  festgesetztCent: Cents;
  /** Zuvor festgesetzte Wirkung (0 beim Erstbescheid). */
  vorherCent: Cents;
  /** Positiv: Nachzahlung. Negativ: Erstattung. Entspricht `festgesetzt − vorher`. */
  saldoCent: Cents;
  gebucht: boolean;
  /** Bei der Änderung: Objekt, dessen 15-%-Grenze überschritten wurde. */
  objektId?: string;
  /** Das Ergebnis, das dieser Bescheid festsetzt (der Stand zum Zeitpunkt der Festsetzung). */
  objekte: ObjektErgebnis[];
  summeVvCent: Cents;
}

export interface SteuerZustand {
  objekte: Record<string, ObjektSteuer>;
  /** Nach Jahr (als Text). */
  jahre: Record<string, Steuerjahr>;
  bescheide: Record<string, Bescheid>;
}

export function leereSteuer(): SteuerZustand {
  return { objekte: {}, jahre: {}, bescheide: {} };
}
