/**
 * Buchungsarten mit Klassifikation (02 §1.3, Tabelle „Buchungsarten“). Jede Art steht genau einmal in `ARTEN`.
 * `stufe`: Cashflow-Stufe (research/10 §1.7). `externeQuelle`: Geld entsteht nur über definierte externe Quellen
 * (INV-02: Gehalt, Darlehensauszahlung, später Miete und Verkauf); alle anderen Arten sind Umbuchungen oder Abflüsse.
 * Darlehensarten bucht nur `bank/engine.ts` (INV-05).
 */

export const BUCHUNGS_ARTEN = [
  'START',
  'GEHALT',
  'LEBENSHALTUNG',
  'KORREKTUR',
  'BESICHTIGUNG',
  'UNTERLAGEN',
  'GUTACHTER',
  'KAUFPREIS',
  'GREST',
  'NOTAR_GRUNDBUCH',
  'MAKLER_KAUF',
  'DARLEHEN_AUSZAHLUNG',
  'ZINS_DARLEHEN',
  'TILGUNG',
  'BEWERBERPRUEFUNG',
  'MIETE_KALT',
  'BK_VORAUSZAHLUNG',
  'HAUSGELD_UMLAGEF',
  'HAUSGELD_NICHT_UMLAGEF',
  'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
  'HAUSGELD_SPITZE',
  'GRUNDSTEUER',
  'SONDERUMLAGE',
  'NKA_SALDO',
  'VERMARKTUNG',
  'RECHTSKOSTEN_MIETER',
  'VERWALTER_HONORAR',
  'VERSICHERUNG_PRAEMIE',
  'VERSICHERUNG_LEISTUNG',
  'INSTANDHALTUNG',
  'MODERNISIERUNG',
  'FOERDERZUSCHUSS',
  'EST_BESCHEID',
  'GUTACHTEN',
  'VERKAUF_ERLOES',
  'VERKAUF_MAKLER',
  'VERKAUF_NOTAR',
  'SPEK_STEUER',
  'NEBENJOB',
  'FAMILIENDARLEHEN',
  'FAMILIENDARLEHEN_RATE',
  'NETZWERK',
  'UMZUG',
] as const;

/** BESICHTIGUNG, UNTERLAGEN, GUTACHTER (ZF): Kosten der Ankaufsprüfung (02 §2.4), gebucht bei Beauftragung. */
export type BuchungsArt = (typeof BUCHUNGS_ARTEN)[number];

export type CashflowStufe = 'OPERATIV' | 'FINANZIERUNG' | 'INVESTITION' | 'PRIVAT';

export interface ArtKlassifikation {
  stufe: CashflowStufe;
  /** true: darf Geld von außen ins System bringen (INV-02). */
  externeQuelle: boolean;
}

export const ARTEN: Readonly<Record<BuchungsArt, ArtKlassifikation>> = {
  START: { stufe: 'PRIVAT', externeQuelle: true },
  GEHALT: { stufe: 'PRIVAT', externeQuelle: true },
  LEBENSHALTUNG: { stufe: 'PRIVAT', externeQuelle: false },
  KORREKTUR: { stufe: 'PRIVAT', externeQuelle: false },
  BESICHTIGUNG: { stufe: 'INVESTITION', externeQuelle: false },
  UNTERLAGEN: { stufe: 'INVESTITION', externeQuelle: false },
  GUTACHTER: { stufe: 'INVESTITION', externeQuelle: false },
  KAUFPREIS: { stufe: 'INVESTITION', externeQuelle: false },
  GREST: { stufe: 'INVESTITION', externeQuelle: false },
  NOTAR_GRUNDBUCH: { stufe: 'INVESTITION', externeQuelle: false },
  MAKLER_KAUF: { stufe: 'INVESTITION', externeQuelle: false },
  DARLEHEN_AUSZAHLUNG: { stufe: 'FINANZIERUNG', externeQuelle: true },
  ZINS_DARLEHEN: { stufe: 'FINANZIERUNG', externeQuelle: false },
  TILGUNG: { stufe: 'FINANZIERUNG', externeQuelle: false },
  BEWERBERPRUEFUNG: { stufe: 'OPERATIV', externeQuelle: false },
  /** Miete ist neben Gehalt und Darlehen die dritte externe Quelle (INV-02); Hausgeld und Vermarktung sind Abflüsse. */
  MIETE_KALT: { stufe: 'OPERATIV', externeQuelle: true },
  BK_VORAUSZAHLUNG: { stufe: 'OPERATIV', externeQuelle: true },
  HAUSGELD_UMLAGEF: { stufe: 'OPERATIV', externeQuelle: false },
  HAUSGELD_NICHT_UMLAGEF: { stufe: 'OPERATIV', externeQuelle: false },
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: { stufe: 'OPERATIV', externeQuelle: false },
  /**
   * Abrechnungsspitze der WEG-Jahresabrechnung (Z10): Nachschuss (Abfluss) oder Guthaben (Zufluss aus der Gemeinschaft,
   * deshalb externe Quelle). Mit `betrkvNr` bei umlagefähigen Positionen.
   */
  HAUSGELD_SPITZE: { stufe: 'OPERATIV', externeQuelle: true },
  /** Grundsteuer (Nr. 1 BetrKV), quartalsweise; umlagefähig. */
  GRUNDSTEUER: { stufe: 'OPERATIV', externeQuelle: false },
  /** Sonderumlage nach Beschluss der Eigentümerversammlung; nie umlagefähig. */
  SONDERUMLAGE: { stufe: 'OPERATIV', externeQuelle: false },
  /** Saldo der Nebenkostenabrechnung: Nachzahlung des Mieters (Zufluss) oder Guthaben (Abfluss). */
  NKA_SALDO: { stufe: 'OPERATIV', externeQuelle: true },
  VERMARKTUNG: { stufe: 'OPERATIV', externeQuelle: false },
  /** Mahn-, Anwalts- und Gerichtskosten gegen Mieter: Verwaltungskosten, nicht umlagefähig (Z9). */
  RECHTSKOSTEN_MIETER: { stufe: 'OPERATIV', externeQuelle: false },
  /** Z13: Honorar deiner Verwaltung (Hausverwaltung, Mietverwaltung, SEV); nie umlagefähig (Recherche 12 §8.3). */
  VERWALTER_HONORAR: { stufe: 'OPERATIV', externeQuelle: false },
  /** Z11: Prämie deiner Policen (mit `betrkvNr` 13 nur bei umlagefähigen Policen), Leistung des Versicherers (externe Quelle). */
  VERSICHERUNG_PRAEMIE: { stufe: 'OPERATIV', externeQuelle: false },
  VERSICHERUNG_LEISTUNG: { stufe: 'OPERATIV', externeQuelle: true },
  /** Z11: Reparaturen, Notreparaturen und Schadenbeseitigung; Modernisierung gehört zur Investition. */
  INSTANDHALTUNG: { stufe: 'OPERATIV', externeQuelle: false },
  MODERNISIERUNG: { stufe: 'INVESTITION', externeQuelle: false },
  /** Z11: Zuschuss zu einer Maßnahme (BEG), mindert die Basis der Umlage nach § 559 (externe Quelle). */
  FOERDERZUSCHUSS: { stufe: 'INVESTITION', externeQuelle: true },
  /** Z12: Erstattung (Zufluss, externe Quelle) oder Nachzahlung (Abfluss) aus dem Einkommensteuerbescheid, gebucht im Bescheidmonat. */
  EST_BESCHEID: { stufe: 'PRIVAT', externeQuelle: true },
  /** Z16: Honorar eines Verkehrswertgutachtens. */
  GUTACHTEN: { stufe: 'INVESTITION', externeQuelle: false },
  /** Z16: Kaufpreis des Verkaufs beim Vollzug (vierte externe Quelle neben Gehalt, Darlehen und Miete); Restschuld und VFE bucht `bank/`. */
  VERKAUF_ERLOES: { stufe: 'INVESTITION', externeQuelle: true },
  NEBENJOB: { stufe: 'PRIVAT', externeQuelle: true },
  FAMILIENDARLEHEN: { stufe: 'FINANZIERUNG', externeQuelle: true },
  FAMILIENDARLEHEN_RATE: { stufe: 'FINANZIERUNG', externeQuelle: false },
  /** Treffen mit Kontakten (02 §2.7): Anbahnung wie eine Besichtigung, keinem Objekt zugeordnet. */
  NETZWERK: { stufe: 'INVESTITION', externeQuelle: false },
  /** Z29: Umzug in die eigene Wohnung oder wieder heraus, privat bezahlt. */
  UMZUG: { stufe: 'PRIVAT', externeQuelle: false },
  /** Z16: Maklerkosten des Verkäufers, Notar und Grundbuchlöschung beim Vollzug. */
  VERKAUF_MAKLER: { stufe: 'INVESTITION', externeQuelle: false },
  VERKAUF_NOTAR: { stufe: 'INVESTITION', externeQuelle: false },
  /** Z16: Steuer auf den Veräußerungsgewinn nach § 23 EStG, im Spiel mit dem Vollzug gebucht (Vereinfachung). */
  SPEK_STEUER: { stufe: 'PRIVAT', externeQuelle: false },
};

/** Arten, die nur die Bank-Engine buchen darf (INV-05). */
export const DARLEHENS_ARTEN: readonly BuchungsArt[] = ['DARLEHEN_AUSZAHLUNG', 'ZINS_DARLEHEN', 'TILGUNG'];

/** Arten der Kaufnebenkosten (`kaufnebenkosten()`, 02 §2.5). */
export const KNK_ARTEN: readonly BuchungsArt[] = ['GREST', 'NOTAR_GRUNDBUCH', 'MAKLER_KAUF'];
