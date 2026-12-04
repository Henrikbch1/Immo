/**
 * Wissen des Spielers über ein Angebot (02 §1.9, §2.4). Aufgedeckt wird nur über Prüfaufträge (Besichtigung,
 * Unterlagen; `aufdeckung.ts`), nie durch Lesen von `wahr` in der Projektion (INV-09). Prüfen ändert `wissen`,
 * nie `wahr` (INV-16).
 *
 * Einheit von `wert` und `spanne` je Merkmal:
 * - MIKROLAGE: Basispunkte relativ zur Region (10 000 = Regionsschnitt).
 * - IST_MIETE: Cent je Monat (netto kalt).
 * - WOHNFLAECHE: m² × 100.
 * - GEWERKE, FEUCHTE, WEG, GRUNDBUCH: Kosten des zugehörigen Mangels in Cent (0 = keiner), siehe `MANGEL_JE_MERKMAL`.
 */
import type { MangelCode } from '../angebote/typen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export const MERKMALE = [
  'MIKROLAGE',
  'IST_MIETE',
  'WOHNFLAECHE',
  'GEWERKE',
  'FEUCHTE',
  'WEG',
  'GRUNDBUCH',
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
  | { stufe: 'SCHAETZUNG'; spanne: [number, number]; basis: 'REGION' | 'TYP' | 'BESICHTIGUNG' }
  | {
      stufe: 'GEPRUEFT';
      wert: number;
      genauigkeitBp: Bp;
      quelle: 'UNTERLAGE' | 'GUTACHTEN' | 'BESICHTIGUNG';
      monat: MonthIndex;
    }
  | { stufe: 'AMTLICH'; wert: number; quelle: 'GRUNDBUCH' | 'BEHOERDE' | 'NOTAR'; monat: MonthIndex };

export type WissensStufe = Wissensstand['stufe'];

/** Prüfschritte mit Befehl (Z6). Gutachter, Erstgespräch und Bank folgen in späteren Sprints. */
export const PRUEF_ARTEN = ['BESICHTIGUNG', 'UNTERLAGEN'] as const;
export type PruefArt = (typeof PRUEF_ARTEN)[number];

/** Prüfauftrag: beauftragt im Monat `beauftragt`, Ergebnis im Posteingang des Monats `fertig`. */
export interface Pruefauftrag {
  art: PruefArt;
  beauftragt: MonthIndex;
  fertig: MonthIndex;
  /** Bei Beauftragung gebuchte Kosten (bleiben auch, wenn das Angebot vorher weg ist). */
  kostenCent: Cents;
}

export interface AngebotsWissen {
  /** Nur Merkmale mit Prüfergebnis; Exposé-Angaben ergänzt die Projektion (`spielerSicht`). */
  merkmale: Partial<Record<Merkmal, Wissensstand>>;
  laufend: Pruefauftrag[];
  /** Abgeschlossene oder abgebrochene Prüfungen (Abbruch: Angebot vorher weggekauft oder zurückgezogen). */
  erledigt: (Pruefauftrag & { ergebnis: 'FERTIG' | 'ABGEBROCHEN' })[];
  /** Belegte Mängel mit Kosten in Cent (aus Unterlagen; Gutachten folgt). Fehlt ein Code, ist nichts belegt. */
  befunde: Partial<Record<MangelCode, Cents>>;
}
