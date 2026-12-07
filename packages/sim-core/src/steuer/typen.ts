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
  | 'VEREINFACHUNG_OHNE_UST'
  | 'VEREINFACHUNG_ZEITANTEIL'
  | 'VEREINFACHUNG_KAUFNEBENKOSTEN'
  | 'VEREINFACHUNG_AUFTEILUNG_REFERENZ'
  | 'VEREINFACHUNG_FENSTER_NLW'
  | 'VEREINFACHUNG_RUECKLAGE';

/** Steuerliche Einordnung einer Buchungsart (`klassen.ts`). */
export type SteuerKlasse = 'EINNAHME' | 'WK_SOFORT' | 'ERHALTUNG' | 'ANSCHAFFUNG' | 'NICHT_SOFORT' | 'NIE';

export type { BuchungsArt, Cents, MonthIndex };
