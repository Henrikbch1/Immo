/**
 * Typen der Bank-Engine (02 §2.6, Z7). Zustand: `Spielstand.bank` (Banken, Anträge) und `Spielstand.darlehen`.
 * Darlehen bucht nur `bank/engine.ts` (INV-05). Die Entscheidung hängt von Antrag und Bankwerten ab, nie vom Zufall
 * (INV-10); Zufall bestimmt nur die Bearbeitungsdauer (Strom `BANK`).
 */

import type { AntragEingabe, UnterlagenId } from '../kalkulation/bankkennzahlen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

export type { AntragEingabe, UnterlagenId };

export type BankProfilId = 'A' | 'B';

/** Was du bei der Bank beantragst (S-17 Schritt 1 und 2); Kaufpreis und Eigenkapital ergeben sich aus dem Kauf. */
export interface Wunsch {
  darlehenCent: Cents;
  zinsbindungJahre: 5 | 10 | 15 | 20;
  anfTilgungBp: Bp;
}

export interface BankWerte {
  bwFaktorBp: Bp;
  mietBasis: 'JBKM' | 'JNKM';
  mietAnrechnungBp: Bp;
  mietAnrechnungOhneVertragBp: Bp;
  stresszinsBp: Bp;
  stressModus: 'NUR_STRESSZINS' | 'STRESSZINS_PLUS_TILGUNG';
  ekQuoteWunschBp: Bp;
  vollfinanzierungNurTopBonitaet: boolean;
  knkFinanzierbarBisCent: Cents;
  minPufferCent: Cents;
  verlangtUnbefristet: boolean;
  minJahreSelbststaendig: number;
  bearbeitungMonate: readonly [min: number, max: number];
}

export interface Bank {
  id: string;
  typ: 'REGIONAL' | 'DIREKT_HYPO';
  profil: BankProfilId;
  werte: BankWerte;
  /** Z24: Diese Bank erreichst du nur über den Vermittler (`profile.ts` `vermittlerBanken`). Fehlt bei deinen eigenen Banken. */
  ueber?: 'VERMITTLER';
}

/** research/10 Zeilen 785 bis 799. */
export type Begruendungscode =
  | 'BESCHAEFTIGUNG_NICHT_GEFESTIGT'
  | 'SELBSTSTAENDIG_ZU_KURZ'
  | 'SCHUFA'
  | 'KAUFPREIS_UEBER_MARKTWERT'
  | 'NEBENKOSTEN_NICHT_FINANZIERBAR'
  | 'DARLEHEN_UEBER_BELEIHUNGSWERT'
  | 'EK_DECKT_NEBENKOSTEN_NICHT'
  | 'VOLLFINANZIERUNG_OHNE_TOP_BONITAET'
  | 'HAUSHALT_UNTERDECKUNG_STRESS'
  | 'KEIN_LIQUIDITAETSPUFFER'
  /** Z15, PS7: Die Portfoliobetrachtung trägt den Kauf trotz Haushaltsunterdeckung (Hinweis) oder verweigert ihn (Gründe). */
  | 'PORTFOLIO_TRAEGT'
  | 'PORTFOLIO_BELEIHUNG_OBJEKT'
  | 'PORTFOLIO_GESAMTBELEIHUNG'
  | 'PORTFOLIO_EINKOMMEN'
  | 'PORTFOLIO_CASHFLOW';

/** Zahlen in Cent, Basispunkten oder Monaten (Einheit steht am Schlüssel, Texte formatiert die UI). */
export interface Grund {
  code: Begruendungscode;
  zahlen: Record<string, number>;
}

export type Entscheidung =
  | {
      typ: 'ZUSAGE';
      darlehenCent: Cents;
      sollzinsBp: Bp;
      zinsbindungJahre: number;
      anfTilgungBp: Bp;
      rateCent: Cents;
      gueltigBis: MonthIndex;
      auflagen: string[];
      gruende: Grund[];
    }
  | {
      typ: 'GEGENANGEBOT';
      maxDarlehenCent: Cents;
      zusaetzlichesEkCent: Cents;
      sollzinsBp: Bp;
      rateCent: Cents;
      gueltigBis: MonthIndex;
      gruende: Grund[];
    }
  | { typ: 'ABSAGE'; gruende: Grund[] }
  | { typ: 'RUECKFRAGE'; fehlend: UnterlagenId[] };

export interface Kreditantrag {
  id: string;
  dealId: string;
  bankId: string;
  gestellt: MonthIndex;
  eingabe: AntragEingabe;
  /** Basiszins bei Antragstellung (eingefroren). */
  basiszinsBp: Bp;
  antwortMonat: MonthIndex;
  entscheidung?: Entscheidung;
  /** Z24: Der Vermittler hat angefragt. Fehlt bei einer direkten Anfrage. */
  ueber?: 'VERMITTLER';
  status: 'LAEUFT' | 'BEANTWORTET' | 'ANGENOMMEN' | 'ABGELEHNT' | 'ABGELAUFEN';
}

export interface Darlehen {
  id: string;
  bankId: string;
  dealId: string;
  objektId: string;
  ursprungCent: Cents;
  restschuldCent: Cents;
  sollzinsBp: Bp;
  anfTilgungBp: Bp;
  rateCent: Cents;
  bindungEnde: MonthIndex;
  auszahlung?: MonthIndex;
  /** Z15: Monat der letzten Zinsvereinbarung (Anschluss); ab hier zählt das Kündigungsrecht. Fehlen = `auszahlung`. */
  vereinbart?: MonthIndex;
  status: 'ZUGESAGT' | 'AUSGEZAHLT' | 'ABGELOEST';
  /** Z17: Stundung der Rate bis einschließlich dieses Monats; die Zinsen laufen weiter und kommen auf die Restschuld (Krise, 02 §2.17). */
  stundungBis?: MonthIndex;
  /** Z15: Sondertilgung im laufenden Darlehensjahr genutzt (B05 setzt am Stichtag zurück); Fehlen = 0. */
  stGenutztCent?: Cents;
  /** Z15: Recht je Darlehensjahr in Basispunkten des Ursprungs; Fehlen = Parameter `bank.sondertilgung.rechtBp`. */
  stRechtBp?: Bp;
  /** Z15: Länge der vereinbarten Zinsbindung in Jahren (für Anzeige und Anschluss); Fehlen = aus dem Antrag. */
  bindungJahre?: number;
  /** Z15: Nach dem Bindungsende ohne Entscheidung: variable Anschlusskondition, jederzeit änderbar. */
  variabel?: true;
  /** Z15: Gewählter Anschluss, wirkt ab `bindungEnde` (Forward oder vorab gewählte Prolongation und Umschuldung). */
  anschluss?: AnschlussWahl;
  /** Z15: Vorgänger im Anschluss (Umschuldung oder Prolongation) mit Monat; nur für die Chronik. */
  anschlussHistorie?: ReadonlyArray<{
    monat: MonthIndex;
    option: AnschlussOption;
    zinsBp: Bp;
    bankId: string;
  }>;
}

export type AnschlussOption = 'PROLONGATION' | 'UMSCHULDUNG' | 'FORWARD' | 'ABLOESUNG' | 'VERKAUF';

/** Bedingungen einer gewählten Anschlussfinanzierung (zum Zeitpunkt der Wahl fest vereinbart). */
export interface AnschlussWahl {
  option: Exclude<AnschlussOption, 'VERKAUF'>;
  bankId: string;
  zinsBp: Bp;
  bindungJahre: number;
  gewaehlt: MonthIndex;
}

/**
 * Finanzierungsbestätigung vor dem Kauf (Z24): Die Bank hat Haushalt, Eigenkapital und Bestand geprüft, kein Objekt. Sie ist
 * keine Zusage. Ob sie noch gilt, rechnet `bestaetigungStand` aus dem Spielstand, gespeichert wird das nie.
 */
export interface Bestaetigung {
  bankId: string;
  monat: MonthIndex;
  gueltigBis: MonthIndex;
  /** Eigenkapital, mit dem die Bank gerechnet hat: höchstens dein Kontostand abzüglich ihrer Mindest-Liquidität. */
  ekEinsatzCent: Cents;
  ergebnis: BestaetigungErgebnis;
  /** Darlehen und Objekte bei der Ausstellung: Kommt eines dazu, ist die Bestätigung überholt. */
  basis: { darlehen: string[]; objekte: string[] };
}

export type BestaetigungErgebnis =
  | {
      typ: 'BESTAETIGT';
      hoechstDarlehenCent: Cents;
      kaufpreisBisCent: Cents;
      /** Was den Betrag begrenzt: der Haushalt (Kreditrahmen) oder dein Eigenkapital. */
      grenze: 'HAUSHALT' | 'EIGENKAPITAL';
    }
  | { typ: 'ABGELEHNT'; gruende: Grund[] };

export interface BankZustand {
  banken: Record<string, Bank>;
  antraege: Record<string, Kreditantrag>;
  /** Z24: die jüngste Bestätigung je Bank. Fehlt, solange du keine angefragt hast (Hash alter Spiele bleibt gleich). */
  bestaetigungen?: Record<string, Bestaetigung>;
}
