/**
 * Pflichtliste der Fachbegriffe (Z20 T2, 06 6.4 „alle Begriffe verlinkt“): jeder Glossar-Begriff muss mindestens einmal
 * im Spiel als `<Begriff>` oder über eine Kennzahl der Erklär-Karte verlinkt sein. Ausgenommen sind Begriffe, die das
 * Spiel nur in Lektionen behandelt; die Lektionen verlinken sie selbst (Build-Test in `begriffe.test.ts`).
 */
import { GLOSSAR } from '@immo/content';

export const NUR_IN_LEKTIONEN: readonly string[] = [
  'bautraegeraufschlag',
  'co2-kostenaufteilung',
  'eigenkapitalrendite',
  'hebeleffekt',
  'investition-ohne-wertsteigerung',
  'negativer-cashflow',
  'regulatorisches-risiko',
  'risikostreuung',
  'selbst-abzahlend',
  'standort',
  'uebersanierung',
  'vvgmbh',
];

/** Begriffe, die noch auf eine Seite warten, mit Zielsprint (Bericht Z20). */
export const OFFEN: readonly string[] = [
  'bruttokaltmiete',
  'grenzsteuersatz',
  'grundschuld',
  'ist-miete',
  'kapitaldienst',
  'kaution',
  'nebenkostenabrechnung',
  'sollmiete',
  'verwaltungskosten',
];

export const PFLICHT_BEGRIFFE: readonly string[] = GLOSSAR.map((b) => b.id).filter(
  (id) => !NUR_IN_LEKTIONEN.includes(id) && !OFFEN.includes(id),
);
