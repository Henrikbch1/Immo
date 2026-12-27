/**
 * Versicherungen und Schäden (02 §2.12, Z11): Policen, Gefahren, Schadenfälle und das Ergebnis der Deckungsprüfung.
 * Jede Deckungsentscheidung trägt einen Code (`DeckungsCode`); Texte formuliert die Oberfläche.
 */

import type { BauteilTyp } from '../gebaeude/typen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export const POLICE_ARTEN = [
  'GEBAEUDE',
  'ELEMENTAR',
  'HAFTPFLICHT',
  'GEWAESSER',
  'GLAS',
  'MIETAUSFALL_BAU',
  'MIETAUSFALL_ZAHLUNG',
  'RECHTSSCHUTZ',
  'BAUHERR',
] as const;
export type PoliceArt = (typeof POLICE_ARTEN)[number];

/** Arten mit Prämie und Selbstbehalt in der Registry; im Spiel wählbar sind `POLICE_WAEHLBAR` (Rechtsschutz und Bauherr folgen mit späteren Phasen). */
export const POLICE_ANGEBOT: readonly PoliceArt[] = [
  'GEBAEUDE',
  'ELEMENTAR',
  'HAFTPFLICHT',
  'GEWAESSER',
  'GLAS',
  'MIETAUSFALL_BAU',
  'MIETAUSFALL_ZAHLUNG',
  'RECHTSSCHUTZ',
  'BAUHERR',
];

export const POLICE_WAEHLBAR: readonly PoliceArt[] = [
  'GEBAEUDE',
  'ELEMENTAR',
  'HAFTPFLICHT',
  'GEWAESSER',
  'MIETAUSFALL_BAU',
  'MIETAUSFALL_ZAHLUNG',
];

export const GEFAHREN = [
  'LEITUNGSWASSER',
  'STURM_HAGEL',
  'BRAND',
  'STARKREGEN',
  'HAFTPFLICHT',
  'GEWAESSER',
  'MIETAUSFALL',
] as const;
export type Gefahr = (typeof GEFAHREN)[number];

export interface Police {
  id: string;
  objektId: string;
  art: PoliceArt;
  abgeschlossenMonat: MonthIndex;
  praemieJahrCent: Cents;
  selbstbehaltCent: Cents;
  /** Versicherungssumme (Gebäudewert 1914 vereinfacht als Neuwert der Wohnung). */
  summeCent: Cents;
  /** Die Police gehört der WEG: die Prämie steckt im Hausgeld, du kannst sie nicht kündigen. */
  ueberWeg?: boolean;
  /** Prämie als Betriebskosten Nr. 13 umlegbar (Mietausfall und Rechtsschutz nie). */
  umlagefaehig: boolean;
  /** Ab diesem Monat gekündigt (wirksam zum Monatsende). */
  gekuendigtZum?: MonthIndex;
  /** Der Versicherer hat gekündigt (E-38). */
  vomVersichererGekuendigt?: boolean;
  /** Prämienaufschlag nach Schäden in Basispunkten. */
  aufschlagBp?: Bp;
}

export type DeckungsCode =
  | 'GEDECKT'
  | 'KEINE_POLICE'
  | 'GEFAHR_NICHT_VERSICHERT'
  | 'POLICE_GEKUENDIGT'
  | 'FRIST_VERSAEUMT'
  | 'UNTER_SELBSTBEHALT'
  | 'VERSCHLEISS'
  | 'UNTERVERSICHERT'
  | 'LEERSTAND_NICHT_GEMELDET';

export interface DeckungsErgebnis {
  gedeckt: boolean;
  grund: DeckungsCode;
  /** Quote der Leistung in Basispunkten (10.000 = volle Erstattung nach Selbstbehalt). */
  quoteBp: Bp;
  leistungCent: Cents;
  selbstbehaltCent: Cents;
  /** Police, auf die sich die Entscheidung stützt. */
  policeId?: string;
}

export type SchadenStatus = 'ENTSTANDEN' | 'GEMELDET' | 'REGULIERT' | 'SELBST_GETRAGEN';

export interface Schadenfall {
  id: string;
  gefahr: Gefahr;
  objektId: string;
  betragCent: Cents;
  monat: MonthIndex;
  status: SchadenStatus;
  /** Bis zu diesem Monat musst du den Schaden melden (Obliegenheit). */
  meldefristMonat: MonthIndex;
  /** Deckungsergebnis zum Zeitpunkt der Meldung; ohne Meldung bleibt es leer. */
  deckung?: DeckungsErgebnis;
  /** Monat der Regulierung (Zahlung des Versicherers). */
  regulierungMonat?: MonthIndex;
  /** Bauteil, dessen Ausfall den Schaden ausgelöst hat (Dach, Leitungen). */
  bauteil?: BauteilTyp;
  /** Das Bauteil war schon beim Kauf am Ende (ZR): Verschleiß, kein Versicherungsfall. */
  verschleiss?: boolean;
  /** Der Schaden wird durch dich repariert (Kosten gebucht). */
  repariert?: boolean;
}

export interface VersicherungsZustand {
  policen: Record<string, Police>;
  schaeden: Record<string, Schadenfall>;
  /** Monate mit gemeldetem Leerstand je Objekt: Monat der Meldung. */
  leerstandGemeldet: Record<string, MonthIndex>;
}
