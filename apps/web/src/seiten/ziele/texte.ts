/** Texte der Ziele-Seite (S-37, Z21 T4): Meilensteine mit verlinktem Wissen, Auszeichnungen, Zielarten. */
import type { AuszeichnungId, MeilensteinId, ZielArt } from '@immo/sim-core';

export interface MeilensteinText {
  titel: string;
  /** Woran der Meilenstein gemessen wird, ein Satz. */
  text: string;
  /** Glossarbegriff und Lektion zum Weiterlesen. */
  begriff?: string;
  lektion?: string;
}

export const MEILENSTEIN_TEXT: Readonly<Record<MeilensteinId, MeilensteinText>> = {
  M1: {
    titel: 'Bankfähig',
    text: 'Deine Lebenshaltung ist bestätigt, und eine Bank hat dir eine Finanzierung zugesagt.',
    begriff: 'haushaltsrechnung',
    lektion: 'l13',
  },
  M2: {
    titel: 'Geprüft gekauft',
    text: 'Vor einem Kaufangebot hast du besichtigt und die Unterlagen angefordert, und der Kauf kam zustande.',
    lektion: 'l01',
  },
  M3: {
    titel: 'Cashflow nicht negativ',
    text: 'Deine Objekte tragen sich über zwölf Monate selbst, vor Steuern.',
    begriff: 'cashflow-vor-steuern',
    lektion: 'l04',
  },
  M4: {
    titel: 'Erstes Mehrfamilienhaus',
    text: 'Ein Mehrfamilienhaus gehört dir.',
    begriff: 'risikostreuung',
    lektion: 'l17',
  },
  M5: {
    titel: 'Spürbarer Cashflow',
    text: 'Im Durchschnitt der letzten zwölf Monate bleibt dir nach Zins, Tilgung und Rücklage ein spürbarer Betrag im Monat.',
    begriff: 'cashflow',
    lektion: 'l04',
  },
  M6: {
    titel: 'Zehn Einheiten',
    text: 'In deinem Bestand sind zehn Wohnungen oder mehr.',
    begriff: 'portfoliobetrachtung',
    lektion: 'l14',
  },
  M7: {
    titel: 'Bonität für Wachstum',
    text: 'Zwei Objekte, zwei Zusagen, und deine Restschulden liegen deutlich unter dem Marktwert.',
    begriff: 'beleihungsauslauf',
    lektion: 'l14',
  },
  M8: {
    titel: 'Bestand über einer Million',
    text: 'Die Marktwerte deiner Objekte zusammen liegen über einer Million Euro.',
    begriff: 'portfoliobetrachtung',
  },
  M9: {
    titel: 'Ein Jahr im Plus nach Steuern',
    text: 'Ein ganzes Jahr mit Objekt hat nach Steuern kein Minus gebracht.',
    begriff: 'cashflow-nach-steuern',
    lektion: 'l03',
  },
  M10: {
    titel: 'Ein Objekt entschuldet',
    text: 'Für ein Objekt ist kein Darlehen mehr offen.',
    begriff: 'restschuld',
    lektion: 'l05',
  },
  M12: {
    titel: 'Krise überstanden',
    text: 'Du hast eine teurere Anschlussfinanzierung oder eine Krise getragen, ohne dass sie dich aus dem Bestand gedrängt hat.',
    begriff: 'anschlussfinanzierung',
    lektion: 'l11',
  },
  M14: {
    titel: 'Nettovermögen über einer Million',
    text: 'Marktwerte minus Restschulden plus Konto ergeben mehr als eine Million Euro.',
    begriff: 'eigenkapital',
    lektion: 'l12',
  },
  M15: {
    titel: 'Davon leben',
    text: 'Der Cashflow nach Steuern deckt über zwölf Monate deine Lebenshaltung.',
    begriff: 'cashflow-nach-steuern',
    lektion: 'l22',
  },
};

export const AUSZEICHNUNG_TEXT: Readonly<
  Record<AuszeichnungId, { titel: string; text: (ziel: number) => string }>
> = {
  SORGFALT_KAEUFE: {
    titel: 'Sorgfältig gekauft',
    text: (n) => `${n} Käufe, jeweils mit Besichtigung und Unterlagen vor dem Angebot.`,
  },
  NKA_FRISTGERECHT: {
    titel: 'Abrechnung rechtzeitig',
    text: () => 'Eine Nebenkostenabrechnung ist fristgerecht bei deinem Mieter angekommen.',
  },
  STEUER_FRISTGERECHT: {
    titel: 'Steuer erledigt',
    text: () => 'Ein Steuerbescheid ist da, die Erklärung war rechtzeitig abgegeben.',
  },
  RESERVE_GEHALTEN: {
    titel: 'Reserve gehalten',
    text: (n) =>
      `Dein Konto lag seit dem ersten Objekt in ${n} Monaten am Monatsende über deiner Reserve-Schwelle.`,
  },
};

export const ZIEL_TITEL: Readonly<Record<ZielArt, string>> = {
  CASHFLOW_MONAT: 'Cashflow im Monat',
  NETTOVERMOEGEN: 'Nettovermögen',
  DAVON_LEBEN: 'Davon leben',
  PRUEFUNGEN: 'Vollständige Prüfungen',
  STRESSTEST: 'Stresstest bestanden',
};
