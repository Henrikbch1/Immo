/**
 * Wissen des Spielers über ein Angebot (02 §1.9, §2.4). Aufgedeckt wird nur über Prüfaufträge (Besichtigung,
 * Unterlagen; `aufdeckung.ts`), nie durch Lesen von `wahr` in der Projektion (INV-09). Prüfen ändert `wissen`,
 * nie `wahr` (INV-16).
 *
 * Einheit von `wert` und `spanne` je Merkmal:
 * - MIKROLAGE: Basispunkte relativ zur Region (10 000 = Regionsschnitt).
 * - IST_MIETE: Cent je Monat (netto kalt).
 * - WOHNFLAECHE: m² × 100.
 * - BELEIHUNGSWERT: Cent (Marktwert × Beleihungswertfaktor der Bank).
 * - GEWERKE, FEUCHTE, WEG, GRUNDBUCH: Kosten des zugehörigen Mangels in Cent (0 = keiner), siehe `MANGEL_JE_MERKMAL`.
 */
import type { MangelCode } from '../angebote/typen.ts';
import type { DokumentWissen } from '../dokumente/typen.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { RundgangWissen } from '../rundgang/typen.ts';
import type { TelefonWissen } from '../telefon/typen.ts';

export const MERKMALE = [
  'MIKROLAGE',
  'IST_MIETE',
  'WOHNFLAECHE',
  'GEWERKE',
  'FEUCHTE',
  'WEG',
  'GRUNDBUCH',
  /** Beleihungswert der Bank (Z7): nur Banken decken ihn auf (Quelle `BANK`). */
  'BELEIHUNGSWERT',
] as const;
export type Merkmal = (typeof MERKMALE)[number];

/** Welcher verdeckte Mangel zu welchem Merkmal gehört (Mietrückstand gehört zur Zeile „Ist-Miete / Rückstände“). */
export const MANGEL_JE_MERKMAL: Readonly<Record<MangelCode, Merkmal>> = {
  GEWERK: 'GEWERKE',
  FEUCHTE: 'FEUCHTE',
  SONDERUMLAGE: 'WEG',
  BAULAST: 'GRUNDBUCH',
  MIETRUECKSTAND: 'IST_MIETE',
};

/**
 * 02 §1.9. Abweichung: `GEPRUEFT.quelle` kennt zusätzlich `BESICHTIGUNG` (Mikrolage ✓ laut Aufdeckungsmatrix 2.4,
 * ohne Unterlage oder Gutachten).
 */
export type Wissensstand =
  | { stufe: 'UNBEKANNT' }
  | { stufe: 'ANGABE'; quelle: 'EXPOSE' | 'VERKAEUFER' | 'MAKLER' | 'MIETER'; wert: number }
  | { stufe: 'SCHAETZUNG'; spanne: [number, number]; basis: 'REGION' | 'TYP' | 'BESICHTIGUNG' | 'UNTERLAGEN' }
  | {
      stufe: 'GEPRUEFT';
      wert: number;
      genauigkeitBp: Bp;
      quelle: 'UNTERLAGE' | 'GUTACHTEN' | 'BESICHTIGUNG' | 'BANK';
      monat: MonthIndex;
    }
  | { stufe: 'AMTLICH'; wert: number; quelle: 'GRUNDBUCH' | 'BEHOERDE' | 'NOTAR'; monat: MonthIndex };

export type WissensStufe = Wissensstand['stufe'];

/** Prüfschritte mit Befehl (Z6). Gutachter, Erstgespräch und Bank folgen in späteren Sprints. */
export const PRUEF_ARTEN = ['BESICHTIGUNG', 'UNTERLAGEN', 'GUTACHTER'] as const;
export type PruefArt = (typeof PRUEF_ARTEN)[number];

/** Prüfauftrag: beauftragt im Monat `beauftragt`, Ergebnis im Posteingang des Monats `fertig`. */
export interface Pruefauftrag {
  art: PruefArt;
  beauftragt: MonthIndex;
  fertig: MonthIndex;
  /** Bei Beauftragung gebuchte Kosten (bleiben auch, wenn das Angebot vorher weg ist). */
  kostenCent: Cents;
}

/** Geprüfte Mieterliste einer Einheit (MFH, Unterlagen): tatsächliche Ist-Miete und laufender Mietrückstand. */
export interface EinheitWissen {
  istMiete: Wissensstand;
  rueckstandCent: Cents;
}

export interface AngebotsWissen {
  /** Nur Merkmale mit Prüfergebnis; Exposé-Angaben ergänzt die Projektion (`spielerSicht`). */
  merkmale: Partial<Record<Merkmal, Wissensstand>>;
  laufend: Pruefauftrag[];
  /** Abgeschlossene oder abgebrochene Prüfungen (Abbruch: Angebot vorher weggekauft oder zurückgezogen). */
  erledigt: (Pruefauftrag & { ergebnis: 'FERTIG' | 'ABGEBROCHEN' })[];
  /** Belegte Mängel mit Kosten in Cent (aus Unterlagen oder vom Gutachter). Fehlt ein Code, ist nichts belegt. */
  befunde: Partial<Record<MangelCode, Cents>>;
  /** Bauteil zum belegten Mangel (ZR): Gewerk vom Gutachter, Sonderumlage aus den Protokollen. */
  befundBauteile?: Partial<Record<MangelCode, BauteilTyp>>;
  /** Dein Anruf vor dem Termin (Z27). Fehlt, solange du nicht angerufen hast. */
  telefonat?: TelefonWissen;
  /** Dein Rundgang (ZR). Fehlt vor dem Termin und bei Besichtigungen von vor ZR. */
  rundgang?: RundgangWissen;
  /** Dein Stapel Unterlagen (Z25). Fehlt vor der Lieferung und bei Unterlagen von vor Z25. */
  dokumente?: DokumentWissen;
  /** Hausgeld je Monat laut Wirtschaftsplan oder Kostenaufstellung (Z25), `eigenCent` trägst du selbst. Nur, wenn du es angestrichen hast. */
  hausgeld?: { gesamtCent: Cents; eigenCent: Cents };
  /** Anteil der Wohnung an der Rücklage der Gemeinschaft (Z25). */
  ruecklageAnteilCent?: Cents;
  /** Letzte Mieterhöhung des Verkäufers und ab wann die nächste möglich ist (Z25). */
  letzteErhoehung?: { monat: MonthIndex; naechsteAb: MonthIndex };
  /** Einbaujahre aus den Unterlagen (ZR). */
  einbauJahre?: Partial<Record<BauteilTyp, number>>;
  /** Nur MFH: je Einheit (Reihenfolge wie im Exposé) die geprüfte Mieterliste. `UNBEKANNT`: Zeile nicht angestrichen. */
  einheiten?: EinheitWissen[];
}

/** Kaufprozess (02 §2.4). Status = weitester erreichter Schritt; Endzustände ABGELEHNT, VERLOREN, BESTAND ('VERKAUFT' erst P5). */
export type DealStatus =
  | 'SICHTUNG'
  | 'VORPRUEFUNG'
  | 'BESICHTIGUNG'
  | 'DETAILPRUEFUNG'
  | 'FINANZIERUNG'
  | 'VERHANDLUNG'
  | 'BEURKUNDUNG'
  | 'BESTAND'
  | 'ABGELEHNT'
  | 'VERLOREN';
export type DealUnter = 'OFFEN' | 'ENTWURF' | 'TERMIN' | 'BEURKUNDET' | 'BEZAHLT';

export interface Gebot {
  monat: MonthIndex;
  runde: number;
  preisCent: Cents;
  antwort?: 'ANGENOMMEN' | 'GEGEN' | 'ABGELEHNT';
  gegenCent?: Cents;
}

/** Erwartung beim Beurkunden, je Monat, für den Kauf-Review (Z8). */
export interface KaufErwartung {
  kaltmieteCent: Cents;
  hausgeldNichtUmlagefCent: Cents;
  zinsCent: Cents;
  tilgungCent: Cents;
  cfVorSteuernCent: Cents;
  text?: string;
}

export interface Deal {
  id: string;
  angebotId: string;
  status: DealStatus;
  unter: DealUnter;
  seit: MonthIndex;
  gebote: Gebot[];
  einigungCent?: Cents;
  antragIds: string[];
  darlehenId?: string;
  termine: {
    entwurfFertig?: MonthIndex;
    terminBis?: MonthIndex;
    beurkundet?: MonthIndex;
    knkFaellig?: MonthIndex;
    kaufpreisFaellig?: MonthIndex;
    nlw?: MonthIndex;
    grundbuch?: readonly [MonthIndex, MonthIndex];
  };
  warnungen: Array<'OHNE_ZUSAGE' | 'UNTERLAGEN_FEHLEN'>;
  erwartung?: KaufErwartung;
  /** Verdeckt: nie in der SpielerSicht (INV-09). */
  verdeckt: { reservationCent: Cents };
  ende?: { monat: MonthIndex; grund: 'ABBRUCH' | 'WEGGEKAUFT' | 'FRIST' | 'ZURUECKGEZOGEN' };
}

/** Merkliste (S-16): Eintrag je Angebot. */
export interface MerkEintrag {
  seit: MonthIndex;
  preisBeimMerkenCent: Cents;
  notiz?: string;
}
