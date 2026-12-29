/**
 * Steuerliche Klasse jeder Buchungsart (02 §1.3, 11 §1.1 bis §1.3, Z12): genau eine je Art, damit eine neue Buchungsart ohne
 * Einordnung den Vollständigkeitstest bricht. Die Steuer-Engine liest nur das Hauptbuch (INV-04) und kennt sonst nichts.
 *
 * - `EINNAHME`: Zufluss in V+V (mit Vorzeichen: ein Guthaben der Nebenkostenabrechnung mindert).
 * - `WK_SOFORT`: sofort abziehbare Werbungskosten (mit Vorzeichen: ein Guthaben der Hausgeldabrechnung mindert).
 * - `ERHALTUNG`: sofort abziehbar, zählt aber für die 15-%-Grenze (Instandsetzung und Modernisierung); ein Zuschuss mindert.
 * - `ANSCHAFFUNG`: nur über die AfA (Kaufpreis und Kaufnebenkosten).
 * - `NICHT_SOFORT`: Cashflow, aber nicht abziehbar, bis das Geld wirklich verbraucht ist (Rücklagenzuführung, LR-31).
 * - `NIE`: berührt V+V nicht (Tilgung, Darlehen, Gehalt, Lebenshaltung, Steuer selbst, Anbahnungskosten).
 */
import { BUCHUNGS_ARTEN, type BuchungsArt } from '../buch/arten.ts';
import type { SteuerKlasse } from './typen.ts';

export const STEUER_KLASSE: Readonly<Record<BuchungsArt, SteuerKlasse>> = {
  START: 'NIE',
  GEHALT: 'NIE',
  LEBENSHALTUNG: 'NIE',
  KORREKTUR: 'NIE',
  /** Kosten der Ankaufsprüfung: Anbahnung vor dem Kauf, im Spiel nicht in V+V (Vereinfachung). */
  BESICHTIGUNG: 'NIE',
  UNTERLAGEN: 'NIE',
  GUTACHTER: 'NIE',
  KAUFPREIS: 'ANSCHAFFUNG',
  GREST: 'ANSCHAFFUNG',
  NOTAR_GRUNDBUCH: 'ANSCHAFFUNG',
  MAKLER_KAUF: 'ANSCHAFFUNG',
  DARLEHEN_AUSZAHLUNG: 'NIE',
  ZINS_DARLEHEN: 'WK_SOFORT',
  /** Tilgung ist nie abziehbar (Vault [[Werbungskosten-bei-Vermietung]]). */
  TILGUNG: 'NIE',
  BEWERBERPRUEFUNG: 'WK_SOFORT',
  MIETE_KALT: 'EINNAHME',
  BK_VORAUSZAHLUNG: 'EINNAHME',
  HAUSGELD_UMLAGEF: 'WK_SOFORT',
  HAUSGELD_NICHT_UMLAGEF: 'WK_SOFORT',
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: 'NICHT_SOFORT',
  HAUSGELD_SPITZE: 'WK_SOFORT',
  GRUNDSTEUER: 'WK_SOFORT',
  SONDERUMLAGE: 'ERHALTUNG',
  NKA_SALDO: 'EINNAHME',
  VERMARKTUNG: 'WK_SOFORT',
  RECHTSKOSTEN_MIETER: 'WK_SOFORT',
  VERWALTER_HONORAR: 'WK_SOFORT',
  VERSICHERUNG_PRAEMIE: 'WK_SOFORT',
  VERSICHERUNG_LEISTUNG: 'EINNAHME',
  INSTANDHALTUNG: 'ERHALTUNG',
  MODERNISIERUNG: 'ERHALTUNG',
  FOERDERZUSCHUSS: 'ERHALTUNG',
  EST_BESCHEID: 'NIE',
  /** Verkauf (Z16): der Erlös steht nicht in V+V; ein Gewinn wird nur über § 23 erfasst (`spekulation.ts`). */
  GUTACHTEN: 'NIE',
  VERKAUF_ERLOES: 'NIE',
  VERKAUF_MAKLER: 'NIE',
  VERKAUF_NOTAR: 'NIE',
  SPEK_STEUER: 'NIE',
  /** Krise (Z17): Nebenjob und Familiendarlehen berühren V+V nicht (der Nebenjob bleibt als Vereinfachung außerhalb der Steuer). */
  NEBENJOB: 'NIE',
  FAMILIENDARLEHEN: 'NIE',
  FAMILIENDARLEHEN_RATE: 'NIE',
  /** Treffen mit Kontakten: Anbahnung wie die Besichtigung, im Spiel nicht in V+V (Vereinfachung). */
  NETZWERK: 'NIE',
  /** Z29: Der eigene Umzug ist privat. */
  UMZUG: 'NIE',
};

/** Arten, die für V+V zählen (Einnahme oder Werbungskosten, auch Erhaltung). */
export const VV_ARTEN: readonly BuchungsArt[] = BUCHUNGS_ARTEN.filter(
  (a) =>
    STEUER_KLASSE[a] === 'EINNAHME' || STEUER_KLASSE[a] === 'WK_SOFORT' || STEUER_KLASSE[a] === 'ERHALTUNG',
);

/** Arten der Erhaltung für die 15-%-Grenze. */
export const ERHALTUNGS_ARTEN: readonly BuchungsArt[] = BUCHUNGS_ARTEN.filter(
  (a) => STEUER_KLASSE[a] === 'ERHALTUNG',
);
