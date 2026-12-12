/**
 * Krise (02 §2.17, 03 O-08): Zustand des Eskalationsautomaten. Stufen des Kerns GRUEN bis SCHWARZ, die Oberfläche zeigt
 * sie als Stufen 0 bis 4, das Lauf-Ende als KrisenStufe 5 (Zuordnung `KRISEN_STUFE_NUMMER`).
 */
import type { MonthIndex } from '../kern/kalender.ts';

export type KrisenStufe = 'GRUEN' | 'GELB' | 'ORANGE' | 'ROT' | 'SCHWARZ';

export const KRISEN_STUFEN: readonly KrisenStufe[] = ['GRUEN', 'GELB', 'ORANGE', 'ROT', 'SCHWARZ'];

/** KrisenStufe der Oberfläche (O-08): 0 bis 4; das Lauf-Ende ist KrisenStufe 5 und kein Wert von `KrisenStufe`. */
export const KRISEN_STUFE_NUMMER: Readonly<Record<KrisenStufe, 0 | 1 | 2 | 3 | 4>> = {
  GRUEN: 0,
  GELB: 1,
  ORANGE: 2,
  ROT: 3,
  SCHWARZ: 4,
};

export type Glaeubiger = 'LEBEN' | 'BANK' | 'WEG' | 'FINANZAMT' | 'VERSORGER' | 'DL';

/** Standard der Zahlungspriorität (02 §2.17): Lebenshaltung, Darlehen, Hausgeld, Steuern, Versorger und Dienstleister. */
export const STANDARD_PRIORITAET: readonly Glaeubiger[] = [
  'LEBEN',
  'BANK',
  'WEG',
  'FINANZAMT',
  'VERSORGER',
  'DL',
];

export type BankStatus = 'NORMAL' | 'MAHNUNG' | 'KUENDIGUNG' | 'VERWERTUNG';

export type OptionId = 'STUNDUNG' | 'VERKAUF' | 'NEBENJOB' | 'FAMILIENDARLEHEN';

export const OPTION_IDS: readonly OptionId[] = ['STUNDUNG', 'VERKAUF', 'NEBENJOB', 'FAMILIENDARLEHEN'];

export type OptionStatus = 'VERFUEGBAR' | 'GEWAEHLT' | 'ABGELEHNT' | 'VERBRAUCHT';

export interface Rueckstand {
  gl: Exclude<Glaeubiger, 'LEBEN'>;
  betragCent: number;
  seit: MonthIndex;
}

export interface KrisenVerlaufEintrag {
  monat: MonthIndex;
  stufe: KrisenStufe;
  /** Reichweite in Hundertsteln Monaten, null ohne Nettoabfluss. */
  reichweiteHundert: number | null;
  giroCent: number;
  /** Was in diesem Monat geschah (Code, Texte stehen in der Oberfläche). */
  ereignis?: string;
}

export interface KrisenZustand {
  stufe: KrisenStufe;
  stufeSeit: MonthIndex;
  /** Erster Monat auf KrisenStufe GELB oder höher in dieser Kette (Basis der Mindestlaufzeit bis zum Lauf-Ende). */
  ersteWarnung?: MonthIndex;
  /** Seit wann dauerhaft ROT oder schlimmer. */
  rotSeit?: MonthIndex;
  reichweiteHundert: number | null;
  dispoRahmenCent: number;
  dispoGenutztCent: number;
  rueckstaende: Rueckstand[];
  bankStatus: BankStatus;
  bankSeit?: MonthIndex;
  prioritaet: Glaeubiger[];
  optionen: Partial<Record<OptionId, OptionStatus>>;
  /** Nebenjob läuft bis zu diesem Monat (einschließlich). */
  nebenjobBis?: MonthIndex;
  /** Familiendarlehen: Rate je Monat bis zu diesem Monat (einschließlich). */
  familienRateCent?: number;
  familienBis?: MonthIndex;
  /** Die Zwangsversteigerung wurde für die Objekte mit Darlehen angestoßen. */
  zwangAusgeloest?: boolean;
  lauflende?: { monat: MonthIndex; grund: 'PRIVATINSOLVENZ' };
  verlauf: KrisenVerlaufEintrag[];
}

/** Eine Option mit Folgenvorschau (03 3.6.2): Wirkungsbeginn und Reichweite danach. */
export interface KrisenOption {
  id: OptionId;
  /** Einmalige Wirkung auf das Girokonto in Cent (positiv = Zufluss). */
  einmalCent: number;
  /** Wirkung je Monat in Cent (positiv = entlastet). */
  monatseffektCent: number;
  wirkungAb: MonthIndex;
  /** Reichweite nach der Option in Hundertsteln Monaten, null ohne Nettoabfluss. */
  reichweiteDanachHundert: number | null;
  /** Nur Aufschub, keine Entlastung (Stundung). */
  verschiebtNur?: MonthIndex;
  objektId?: string;
  status: OptionStatus;
}
