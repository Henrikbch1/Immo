/** Texte der Portfolio-Übersicht: Linsen, Bewertungscodes, Kennzahl-Titel. Der Kern liefert nur Schlüssel und Codes. */
import type { Linse, Stufe } from '@immo/sim-core';
import type { GruppeId, SortId } from './suche.ts';

export const LINSE_TITEL: Readonly<Record<Linse, string>> = {
  CASHFLOW: 'Cashflow',
  FINANZIERUNG: 'Finanzierung',
  RISIKO: 'Risiko',
  STEUERN: 'Steuern',
  WERT: 'Wert',
};

export const LINSE_FRAGE: Readonly<Record<Linse, string>> = {
  CASHFLOW: 'Was bleibt im Monat übrig, und wo steht etwas leer?',
  FINANZIERUNG: 'Wie hoch sind die Schulden, und wann läuft die Zinsbindung aus?',
  RISIKO: 'Wo steht ein Objekt auf der Kippe?',
  STEUERN: 'Wie fällt das Ergebnis aus Vermietung und Verpachtung aus?',
  WERT: 'Was ist das Objekt wert, und wie viel Eigenkapital steckt darin?',
};

export const GRUPPE_TITEL: Readonly<Record<GruppeId, string>> = {
  KEINE: 'Keine Gruppierung',
  REGION: 'Nach Region',
  OBJEKTART: 'Nach Objektart',
  BANK: 'Nach Bank',
};

export const SORT_TITEL: Readonly<Record<SortId, string>> = {
  objekt: 'Objekt',
  bewertung: 'Bewertung (schwächste zuerst)',
  wert: 'Hauptwert der Linse',
};

export const OBJEKTART_TEXT = { ETW: 'Eigentumswohnung', MFH: 'Mehrfamilienhaus' } as const;

export const STUFE_TEXT: Readonly<Record<Stufe, string>> = {
  GUT: 'in Ordnung',
  ACHTUNG: 'Achtung',
  KRITISCH: 'kritisch',
};

/** Satz zum Bewertungscode einer Linse (Text steht neben dem Icon, nie nur Farbe). */
export const BEWERTUNG_TEXT: Readonly<Record<string, string>> = {
  'cashflow.offen': 'Der erste Monat läuft noch.',
  'cashflow.positiv': 'Der Monat schließt im Plus.',
  'cashflow.leerstand': 'Plus, aber mindestens eine Einheit steht leer.',
  'cashflow.knapp': 'Der Monat schließt im Minus, aber knapp.',
  'cashflow.negativ': 'Du legst im Monat deutlich zu.',
  'finanzierung.schuldenfrei': 'Kein Darlehen.',
  'finanzierung.solide': 'Beleihung und Bindung im Rahmen.',
  'finanzierung.beleihungErhoeht': 'Beleihung erhöht.',
  'finanzierung.beleihungHoch': 'Beleihung hoch.',
  'finanzierung.bindungEndet': 'Die Zinsbindung endet bald.',
  'risiko.punkte0': 'Kein Warnzeichen.',
  'risiko.punkte1': 'Ein Warnzeichen.',
  'risiko.punkte2': 'Zwei Warnzeichen.',
  'risiko.punkte3': 'Drei oder mehr Warnzeichen.',
  'steuern.verlust': 'Steuerlicher Verlust im Jahr.',
  'steuern.klein': 'Überschuss klein, kaum Steuer.',
  'steuern.ueberschuss': 'Hoher Überschuss, Steuer bedenken.',
  'wert.gestiegen': 'Wert höher als beim Erwerb.',
  'wert.leichtRueckgang': 'Wert etwas niedriger als beim Erwerb.',
  'wert.rueckgang': 'Wert deutlich niedriger als beim Erwerb.',
  'wert.unterWasser': 'Restschuld liegt über dem Wert.',
  'klumpen.regionKonzentriert': 'Ein großer Teil deines Werts liegt in einer Region.',
  'klumpen.regionStreut': 'Die Regionen sind breit gestreut.',
  'klumpen.regionEinObjekt': 'Du hast erst ein Objekt, noch keine Streuung.',
  'klumpen.bankEinObjekt': 'Bei einem Objekt liegt alles bei einer Bank, das ist normal.',
  'klumpen.keineSchulden': 'Hier gibt es noch nichts zu bewerten.',
  'klumpen.bankKonzentriert': 'Ein großer Teil deiner Schulden liegt bei einer Bank.',
  'klumpen.bankStreut': 'Die Schulden verteilen sich auf mehrere Banken.',
  'klumpen.bindungBuendelt': 'Viele Zinsbindungen enden im nächsten Jahr.',
  'klumpen.bindungVerteilt': 'Die Zinsbindungen enden verteilt.',
};

/** Codes ohne Urteil: „in Ordnung“ wäre hier eine Aussage über etwas, das es noch nicht gibt. */
export const OHNE_URTEIL: ReadonlySet<string> = new Set([
  'cashflow.offen',
  'klumpen.regionEinObjekt',
  'klumpen.bankEinObjekt',
  'klumpen.keineSchulden',
]);

export const KLUMPEN_TITEL = {
  REGION: 'Region',
  BANK: 'Bank',
  BINDUNGSENDE: 'Zinsbindung endet in zwölf Monaten',
} as const;
