/**
 * Unterlagen (Z25, 02 §2.4): ein Stapel aus Dokumenten mit einzelnen Stellen. Der Stapel ist eine reine Funktion (`stapel.ts`) und steht
 * nie im Spielstand; gespeichert wird nur, was du geöffnet und angestrichen hast. Texte schreibt die Oberfläche aus `@immo/content`.
 */
import type { MangelCode } from '../angebote/typen.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Hilfestufe } from '../speichern/spielstand.ts';

export const DOKUMENT_ARTEN = [
  'ANSCHREIBEN',
  'PROTOKOLL',
  'PROTOKOLL_VORJAHR',
  'WIRTSCHAFTSPLAN',
  'KOSTENAUFSTELLUNG',
  'MIETVERTRAG',
  'LASTEN',
  'ENERGIEAUSWEIS',
  'VERSICHERUNG',
] as const;
export type DokumentArt = (typeof DOKUMENT_ARTEN)[number];

/** Stelle in einem Dokument, zum Beispiel `PROTOKOLL.MASSNAHME` oder `MIETVERTRAG.EINHEIT.3`. */
export type StellenId = `${DokumentArt}.${string}`;

/**
 * Was eine Stelle wert ist. Verlässt den Kern erst nach dem Abschluss (INV-09). `GUT_ZU_WISSEN`: ein echter Prüfpunkt ohne Betrag und ohne Frist, die
 * dich heute bindet. `HARMLOS`: klingt vielleicht nach etwas, ist aber üblich.
 */
export type StellenUrteil = 'WICHTIG' | 'STIMMT' | 'GUT_ZU_WISSEN' | 'HARMLOS';

/** Was eine angestrichene Stelle in deine Akte schreibt (beim Abschluss, `logik.ts`). */
export type Beitrag =
  | { art: 'MERKMAL'; merkmal: 'IST_MIETE' | 'WOHNFLAECHE'; wert: number }
  | { art: 'BEFUND'; code: MangelCode; kostenCent: Cents; bauteil?: BauteilTyp }
  /** Je Monat; beim Haus die laufenden Kosten ohne Versicherung. `eigenCent`: was du nicht auf den Mieter umlegen kannst, samt Rücklage. */
  | { art: 'HAUSGELD'; gesamtCent: Cents; eigenCent: Cents }
  | { art: 'RUECKLAGE'; anteilCent: Cents }
  | { art: 'ERHOEHUNG'; monat: MonthIndex; naechsteAb: MonthIndex }
  | { art: 'EINHEIT'; nr: number; flaecheM2x100: number; istMieteCent: Cents; rueckstandCent: Cents };

/** Werte für die Platzhalter im Text. Der Name sagt die Einheit: `…Cent`, `…M2x100`, `…Bp`, `…Monat`, sonst Zahl oder Code. */
export type DokumentWerte = Readonly<Record<string, number | string>>;

export interface DokumentStelle {
  id: StellenId;
  /** Fassung des Textes ab 0. */
  variante: number;
  werte: DokumentWerte;
  urteil: StellenUrteil;
  beitrag?: Beitrag[];
  /** Zusätzliche Werte für die Auflösung, etwa die Angabe aus dem Exposé. */
  loesung?: DokumentWerte;
  /** Wichtig nur zusammen mit dieser Stelle. Hast du sie nicht angestrichen, würde das Urteil sie verraten (`select.ts`). */
  nurMit?: StellenId;
}

export interface Dokument {
  art: DokumentArt;
  /** Angaben im Kopf des Blatts, etwa der Monat der Versammlung. */
  kopf: DokumentWerte;
  /** Leer beim Energieausweis: Den zeigt das Blatt aus `energie/`, dort gibt es nichts anzustreichen. */
  stellen: DokumentStelle[];
}

/** Was du mit einem Stapel gemacht hast (`AngebotsWissen.dokumente`). Der Inhalt steht nie hier, er folgt aus Angebot, Seed und Monat. */
export interface DokumentWissen {
  /** Monat der Lieferung: Danach richtet sich der Stand der Rücklage. */
  geliefert: MonthIndex;
  offen: boolean;
  /** true: du liest selbst. false: nach der Checkliste abgearbeitet. */
  selbst: boolean;
  /** Hilfestufe bei der Lieferung: Lernmodus zeigt und trägt Überlesenes nach, Profi bekommt die unwichtigen Seiten dazu. */
  stufe: Hilfestufe;
  gelesen: DokumentArt[];
  angestrichen: StellenId[];
}
