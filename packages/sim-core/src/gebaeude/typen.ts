/**
 * Gebäude und Bauteile (02 §2.11, Z11). Die Wahrheit (`zustandWahr`, `restnutzungWahrMonate`) ist verdeckt (INV-09, INV-32):
 * der Spieler sieht nur sein `wissen` (Schätzung aus Besichtigung oder Unterlagen), das die Wahrheit nie verändert.
 */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { UmlageVerfahren } from './umlage559.ts';

export const BAUTEIL_TYPEN = [
  'DACH',
  'FASSADE',
  'FENSTER',
  'HEIZUNG',
  'LEITUNGEN',
  'ELEKTRIK',
  'BAD',
  'BODEN',
] as const;
export type BauteilTyp = (typeof BAUTEIL_TYPEN)[number];

/** Bauteile, die ausfallen können und Folgen haben (Heizung: Mangel und E-26; Dach und Leitungen: Schadenfall). */
export const AUSFALL_TYPEN: readonly BauteilTyp[] = ['HEIZUNG', 'DACH', 'LEITUNGEN'];

export type Heizungstraeger = 'GAS' | 'OEL' | 'FERNWAERME' | 'WP';

export interface Bauteil {
  typ: BauteilTyp;
  /** Sondereigentum oder Gemeinschaftseigentum (bei ETW laut Teilungserklärung, 12 §4.1). */
  eigentum: 'SE' | 'GE';
  einbauJahr: number;
  /** Nominale Lebensdauer in Jahren (Registry, GESCHÄTZT). */
  lebensdauerJ: number;
  /** 0 bis 100, verdeckt. */
  zustandWahr: number;
  /** Verbleibende Nutzungsdauer in Monaten, verdeckt; 0 = überfällig. */
  restnutzungWahrMonate: number;
  /** Kosten des Austauschs je m² Wohnfläche der Wohnung (bei Gemeinschaftseigentum dein Anteil). */
  kostenAustauschCentProQm: Cents;
  /** Monat, in dem der Ausfall eintrat; gesetzt bis zur Reparatur oder zum Austausch. */
  ausgefallenSeit?: MonthIndex;
  /** Notreparaturen seit dem Einbau: verkürzen die verbleibende Lebensdauer. */
  notreparaturen?: number;
  /** War beim Kauf ein Mangel (ZF): überfällig, teurer und anfälliger, bis es ersetzt ist. */
  mangel?: true;
}

export type WissensQuelle = 'UNBEKANNT' | 'UNTERLAGEN' | 'BESICHTIGUNG' | 'NACHWEIS';

/** Spielerwissen je Bauteil: Schätzung des Zustands, Quelle, Unsicherheit (Spanne ± Punkte). Ändert nie die Wahrheit. */
export interface BauteilWissen {
  quelle: WissensQuelle;
  /** Geschätzter Zustand 0 bis 100. */
  zustandGeschaetzt: number;
  spanne: number;
}

export interface Gebaeude {
  objektId: string;
  baujahr: number;
  flaecheM2x100: number;
  bauteile: Bauteil[];
  heizung: { traeger: Heizungstraeger; einbauJahr: number };
  /** Spezifische Emission in Zehntel kg CO₂ je m² und Jahr (Archetyp nach Baujahr, Rechenannahme). */
  co2Kgx10: number;
  wissen: Partial<Record<BauteilTyp, BauteilWissen>>;
}

/** Projekt einer Maßnahme (02 §2.11): von der Planung bis zur Abnahme. */
export type ProjektStatus = 'GEPLANT' | 'ANGEBOTE' | 'ANGEKUENDIGT' | 'BEAUFTRAGT' | 'BAU' | 'ABGENOMMEN';
export type MassnahmeUmfang = 'INSTANDSETZUNG' | 'MODERNISIERUNG';

export interface ProjektAngebot {
  nr: number;
  /** Angebotspreis, den du siehst. */
  kostenCent: Cents;
  dauerMonate: number;
  /** Anteil der Zusatzkosten, die erst im Bau auftauchen können (verdeckt bis zur Abnahme). */
  zusatzRisikoBp: number;
  /** Dienstleisterqualität 1 bis 3 (3 = beste). */
  qualitaet: 1 | 2 | 3;
}

export interface Bauprojekt {
  id: string;
  objektId: string;
  bauteil: BauteilTyp;
  umfang: MassnahmeUmfang;
  status: ProjektStatus;
  angebote: ProjektAngebot[];
  gewaehlt?: number;
  /** Vereinbarte Kosten (gewähltes Angebot), später plus Mehrkosten. */
  kostenCent: Cents;
  mehrkostenCent: Cents;
  foerderungCent: Cents;
  dauerMonate: number;
  /** Monat der Beauftragung, des Baubeginns, der Abnahme. */
  beauftragtMonat?: MonthIndex;
  baubeginn?: MonthIndex;
  abnahmeMonat?: MonthIndex;
  /** Monat der Ankündigung gegenüber dem Mieter (§ 555c). */
  angekuendigtMonat?: MonthIndex;
  /** Bereits gebuchte Abschläge. */
  bezahltCent: Cents;
  erstelltMonat: MonthIndex;
  /** Anteil der Kosten, der ohnehin Instandhaltung gewesen wäre (Alter durch Lebensdauer bei der Beauftragung), in bp. */
  erhaltungsanteilBp: number;
  /** Preisabschlag deines Handwerkers (02 §2.7) in Basispunkten, in den Angeboten schon enthalten; fehlt ohne Abschlag. */
  nachlassBp?: number;
  /** Umlage nach § 559 wurde erklärt (Verfahren und Monatsbetrag). */
  umlage?: { verfahren: UmlageVerfahren; erhoehungCent: Cents; monat: MonthIndex };
}
