/**
 * Verbindung zwischen Kennzahlen und Glossar (Z20 T2): Schlüssel eines Rechenkerns zu einem Glossar-Begriff. Die
 * Erklär-Karte verlinkt damit auf das Glossar, und das Glossar öffnet die Erklär-Karte am Beispielobjekt.
 */
export const BEGRIFF_ZU_SCHLUESSEL: Readonly<Record<string, string>> = {
  'rendite.brutto': 'bruttomietrendite',
  'rendite.netto': 'nettomietrendite',
  'rendite.faktor': 'kaufpreisfaktor',
  'rendite.eigenkapital': 'eigenkapitalrendite',
  'knk.summe': 'kaufnebenkosten',
  'knk.grest': 'grunderwerbsteuer',
  'kauf.gesamtkosten': 'gesamtkaufkosten',
  'kauf.finanzierungsquote': 'eigenkapital',
  'kauf.eigeneMittel': 'eigenkapital',
  'miete.jahr': 'nettokaltmiete',
  'kosten.nichtUmlagefaehigJahr': 'nicht-umlagefaehige-kosten',
  'reserve.instandhaltungJahr': 'instandhaltungsreserve',
  'reserve.instandhaltungSatz': 'instandhaltungsreserve',
  'reserve.mietausfallJahr': 'mietausfallreserve',
  'cf.operativ': 'operativer-cashflow',
  'cf.nachFinanzierung': 'cashflow-vor-steuern',
  'cf.nachSteuern': 'cashflow-nach-steuern',
  'cf.liquiditaetNachRuecklagen': 'liquiditaetspuffer',
  'steuer.ergebnis': 'steuerliches-ergebnis',
  'bank.beleihungswert': 'beleihungswert',
  'bank.beleihungsauslauf': 'beleihungsauslauf',
  'bank.anrechenbareMiete': 'sicherheitsabschlag',
  'bank.kapitaldienstStress': 'stresszins',
  'bank.haushaltsMax': 'haushaltsrechnung',
  'bank.ueberschuss': 'haushaltsrechnung',
  'bank.liquideNachKauf': 'liquiditaetspuffer',
};

/** Erste Kennzahl der Vollkalkulation zu einem Begriff (für „In Erklär-Karte öffnen“); `undefined`, wenn keine passt. */
export function schluesselZuBegriff(begriff: string): string | undefined {
  return Object.entries(BEGRIFF_ZU_SCHLUESSEL).find(([, b]) => b === begriff)?.[0];
}
