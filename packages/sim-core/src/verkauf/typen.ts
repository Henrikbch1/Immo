/**
 * Typen für Bewertung und Verkauf (02 §2.16, Z16). Zustand: `Spielstand.verkauf` (Schema 10). Der Wert eines Objekts wird
 * nie gespeichert, sondern aus dem Wertkern berechnet; gespeichert werden nur Gutachten (sie decken auf und ändern den
 * wahren Wert nie, INV-16) und Verkaufsvorgänge samt den Abschlüssen vollzogener Verkäufe.
 */
import type { Objekt } from '../bestand/typen.ts';
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Einheit } from '../vermietung/typen.ts';

/** Ergebnis eines Gutachtens: nur das, was der Spieler sieht (Wert und Genauigkeit), nie `δ` oder der wahre Wert. */
export interface Gutachten {
  /** `G1`, `G2`, … in Reihenfolge der Beauftragung. */
  id: string;
  objektId: string;
  beauftragt: MonthIndex;
  /** Monat, in dem das Ergebnis ankommt. */
  fertig: MonthIndex;
  honorarCent: Cents;
  /** Gutachterwert (wahr × (1 + δ)); erst ab `fertig` im Spielerwissen. */
  wertCent: Cents;
  /** Ausgewiesene Genauigkeit (± Anteil des Werts, Basispunkte). */
  genauigkeitBp: number;
  /** Preisindex der Region zum Zeitpunkt des Gutachtens (Marktinformation, die du kennst): Grundlage der Fortschreibung. */
  preisIdx: number;
}

/** Kanal des Verkaufs; Off-Market folgt in P7. `ZWANG` ist die Zwangsversteigerung (Z17 ruft sie auf). */
export type Kanal = 'MAKLER' | 'PRIVAT' | 'ZWANG';
export const KANAELE: readonly Kanal[] = ['MAKLER', 'PRIVAT', 'ZWANG'];

export type VerkaufStatus =
  | 'VORBEREITUNG'
  | 'VERMARKTUNG'
  | 'VERHANDLUNG'
  | 'BEURKUNDET'
  | 'VOLLZOGEN'
  | 'ABGEBROCHEN';

/** Kaufgebot eines Interessenten. Die Finanzierung des Käufers kann bis zum Vollzug scheitern. */
export interface Kaufgebot {
  /** `B<nr>` je Vorgang. */
  id: string;
  monat: MonthIndex;
  preisCent: Cents;
  /** `OFFEN` bis zur Entscheidung; `ANGENOMMEN`, `ABGELEHNT` (du hast ein anderes angenommen), `ZURUECKGEZOGEN` (Käufer springt ab). */
  status: 'OFFEN' | 'ANGENOMMEN' | 'ABGELEHNT' | 'ZURUECKGEZOGEN';
}

export type AbbruchGrund = 'NOTLAGE' | 'SPIELER' | 'FINANZIERUNG_GESCHEITERT' | 'KAEUFER_SPRINGT_AB';

export interface Verkaufsvorgang {
  /** `V1`, `V2`, … */
  id: string;
  objektId: string;
  kanal: Kanal;
  listenpreisCent: Cents;
  /** Gebote unter diesem Preis lehnt der Vorgang beim Eingang ab (A08); sie erscheinen abgelehnt im Tracker. */
  mindestpreisCent?: Cents;
  status: VerkaufStatus;
  /** Monat, in dem das Inserat beginnt (Vorbereitung endet). */
  beginn: MonthIndex;
  /** Gebote in der Reihenfolge ihres Eingangs. */
  gebote: Kaufgebot[];
  /** Angenommenes Kaufgebot und der vereinbarte Preis. */
  angenommen?: { geboteId: string; preisCent: Cents; monat: MonthIndex };
  /** Monat der Beurkundung und des geplanten Vollzugs (Besitzübergang, Zahlung des Kaufpreises). */
  beurkundet?: MonthIndex;
  vollzugMonat?: MonthIndex;
  /** Bis dahin angefallene Kosten (z. B. Inseratskosten); Abbruch hinterlässt nur diese Buchungen. */
  kostenCent: Cents;
  abbruch?: { monat: MonthIndex; grund: AbbruchGrund };
  /** Notverkauf unter Zeitdruck oder Zwangsversteigerung (Z17 löst beides aus): der Preis steht fest, bei Unterdeckung bleibt die Restschuld bestehen. */
  notlage?: 'NOTVERKAUF' | 'ZWANG';
  /** Anzahl der Preisänderungen (jede senkt oder hebt die Nachfrage nach dem Preis neu). */
  preisaenderungen: number;
}

/** Stufen des Erlös-Wasserfalls (02 §2.16), alle in Cent und vorzeichenrichtig als positive Beträge der Stufe. */
export interface Wasserfall {
  preisCent: Cents;
  maklerCent: Cents;
  /** Inserat des Privatverkaufs, beim Start gezahlt (0 bei Makler). */
  inseratCent: Cents;
  notarLoeschungCent: Cents;
  restschuldCent: Cents;
  vfeCent: Cents;
  steuerCent: Cents;
  /** Kaution geht mit dem Mietvertrag an den Käufer und war nie Liquidität (INV-24): wirkt mit 0 auf den Erlös. */
  kautionUndAbgrenzungCent: Cents;
  /** Preis minus alle Abzüge (mit dem Inserat); Δ Liquidität des ganzen Vorgangs. */
  nettoCent: Cents;
}

/** Abschluss eines vollzogenen Verkaufs: der Bestand ist leer, die Steuer des Jahres liest hier (INV-04, § 23). */
export interface VerkaufsAbschluss {
  objektId: string;
  vorgangId: string;
  monat: MonthIndex;
  kanal: Kanal;
  wasserfall: Wasserfall;
  /** Archiv des Objekts: nötig für AfA bis zum Verkauf und für die Steuer des Veräußerungsjahres. */
  objekt: Objekt;
  einheiten: Einheit[];
  /** Restschuld, die nach einem Notverkauf oder einer Versteigerung bei der Bank bleibt (nie gelöscht). */
  restschuldBleibtCent?: Cents;
  /** Gewinn nach § 23 EStG (Cent, kann negativ sein) und Anteil an der Steuer; `steuerfrei`: Frist oder Eigennutzung. */
  spekulation: {
    gewinnCent: Cents;
    steuerfrei: boolean;
    grund: 'FRIST' | 'EIGENNUTZUNG' | 'FREIGRENZE' | null;
  };
}

export interface VerkaufZustand {
  gutachten: Record<string, Gutachten>;
  vorgaenge: Record<string, Verkaufsvorgang>;
  /** Nach Objekt-Id. */
  vollzogen: Record<string, VerkaufsAbschluss>;
}

export function leererVerkauf(): VerkaufZustand {
  return { gutachten: {}, vorgaenge: {}, vollzogen: {} };
}
