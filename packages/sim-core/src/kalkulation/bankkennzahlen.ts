/**
 * Bankkennzahlen K31 bis K35 (02 §2.5, research/10 §1.4 und §2.4): Beleihungswert, Beleihungsauslauf, Kaufnebenkosten,
 * Haushaltsüberschuss und höchstes Darlehen. Reine Funktionen der Schicht „Kalkulation“: sie kennen nur die Eingabe und
 * den Ansatz der Bank, nie `bank/` oder den Spielstand. Die Entscheidung trifft `bank/pruefe.ts`.
 */
import type { Bp, Cents } from '../kern/geld.ts';
import type { Bundesland } from '../parameter/parameter.ts';
import type { Kennzahl } from './kennzahl.ts';

/** Unterlagen für den Kreditantrag (03 S-17 Schritt 3): persönliche und Objektunterlagen. */
export const PERSOENLICHE_UNTERLAGEN = [
  'SELBSTAUSKUNFT',
  'GEHALTSNACHWEISE',
  'ARBEITSVERTRAG',
  'STEUERBESCHEIDE',
  'KONTOAUSZUEGE',
  'EK_NACHWEIS',
] as const;
export const OBJEKT_UNTERLAGEN = ['EXPOSE', 'GRUNDBUCHAUSZUG', 'MIETVERTRAG', 'WEG_PROTOKOLLE'] as const;
export type UnterlagenId = (typeof PERSOENLICHE_UNTERLAGEN)[number] | (typeof OBJEKT_UNTERLAGEN)[number];

export type Beschaeftigungsart = 'UNBEFRISTET' | 'PROBEZEIT' | 'BEFRISTET' | 'SELBSTSTAENDIG';

export interface AntragEingabe {
  objekt: {
    kaufpreisCent: Cents;
    marktwertCent: Cents;
    bundesland: Bundesland;
    nkmIstMonatCent: Cents;
    kalteBkMonatCent: Cents;
    mietvertragVorhanden: boolean;
    maklerSatzBp: Bp | null;
  };
  darlehenWunschCent: Cents;
  zinsbindungJahre: 5 | 10 | 15 | 20;
  anfTilgungBp: Bp;
  ekEinsatzCent: Cents;
  person: {
    nettoMonatCent: Cents;
    beschaeftigung: Beschaeftigungsart;
    jahreSelbststaendig?: number;
    personen: number;
    wohnkostenMonatCent: Cents;
    lebenshaltungIstMonatCent: Cents;
    ratenMonatCent: Cents;
    dispoRahmenCent: Cents;
    kartenRahmenCent: Cents;
    schufaNegativ: boolean;
  };
  liquideCent: Cents;
  bestand: ReadonlyArray<{
    nkmIstMonatCent: Cents;
    kalteBkMonatCent: Cents;
    kapitaldienstMonatCent: Cents;
    nuKostenMonatCent: Cents;
  }>;
  unterlagen: ReadonlyArray<UnterlagenId>;
}

/** Rechenansatz einer Bank (Auszug aus `BankWerte` plus Haushaltspauschalen); kennt `bank/` nicht. */
export interface BankAnsatz {
  bwFaktorBp: Bp;
  mietBasis: 'JBKM' | 'JNKM';
  mietAnrechnungBp: Bp;
  mietAnrechnungOhneVertragBp: Bp;
  stresszinsBp: Bp;
  stressModus: 'NUR_STRESSZINS' | 'STRESSZINS_PLUS_TILGUNG';
  lebenshaltungPauschaleCent: Cents;
  rahmenBelastungBp: Bp;
}

export interface Bankrechnung {
  beleihungswert: Kennzahl;
  beleihungsauslauf: Kennzahl;
  knk: Kennzahl;
  anrechenbareMiete: Kennzahl;
  einnahmen: Kennzahl;
  ausgaben: Kennzahl;
  kapitaldienstStress: Kennzahl;
  ueberschuss: Kennzahl;
  haushaltsMax: Kennzahl;
  liquideNachKauf: Kennzahl;
  ekQuote: Kennzahl;
}
