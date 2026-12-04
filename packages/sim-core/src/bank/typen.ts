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
  | 'KEIN_LIQUIDITAETSPUFFER';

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
  status: 'ZUGESAGT' | 'AUSGEZAHLT';
}

export interface BankZustand {
  banken: Record<string, Bank>;
  antraege: Record<string, Kreditantrag>;
}
