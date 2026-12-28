/**
 * Pflichtliste der Fachbegriffe (Z20, 06 6.4 „alle Begriffe verlinkt“): jeder Glossar-Begriff muss mindestens einmal
 * im Spiel verlinkt sein, als `<Begriff>`, über eine Kennzahl der Erklär-Karte oder in einer Lektion (Build-Test in
 * `begriffe.test.ts`). Ausgenommen sind nur Begriffe, die noch auf eine Seite warten.
 */
import { GLOSSAR } from '@immo/content';

/** Begriffe, die noch auf eine Seite warten, mit Zielsprint (Bericht Z20). */
export const OFFEN: readonly string[] = [
  'bruttokaltmiete',
  // Kommt mit der Seite zum Lesen der Unterlagen (Z25 T8).
  'dienstbarkeit',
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
  (id) => !OFFEN.includes(id),
);
