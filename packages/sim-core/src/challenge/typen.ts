/**
 * Challenge (01 §4, 02 §3.2, Z21 T5): ein Szenario mit festem Seed, einer Aufgabe, einer Frist in Spielmonaten und einer
 * Abschlussbedingung. Die Datei mit Texten und Musterlösung liegt in `@immo/content`; der Kern kennt nur diese Form
 * (strukturell gleich, Test in `@immo/content`). Ergebnisse hängen nur von den Befehlen ab (Seed-Mining).
 */
import type { MonthIndex } from '../kern/kalender.ts';
import type { LernzielBedingung } from '../wertung/lernziele.ts';
import type { RasterId } from '../wertung/raster.ts';

/**
 * Bedingungen zum Abschluss: die Lernziel-Bedingungen aus Z18 und vier eigene. Haltebedingungen (`KONTO_NIE_NEGATIV`,
 * `OBJEKT_GEHALTEN`) gelten bis zum Ende der Frist; sie sind erst dann erfüllt, verletzt aber sofort.
 */
export type AbschlussBedingung =
  | LernzielBedingung
  /** Ein Anschluss (Prolongation, Umschuldung, Forward) ist vereinbart oder wirkt schon. */
  | { typ: 'ANSCHLUSS_VEREINBART' }
  /** Eine Bank hat abgelehnt, und du hast trotzdem eine Finanzierung angenommen (Zusage oder Gegenangebot). */
  | { typ: 'ZUSAGE_NACH_ABSAGE' }
  /** Für ein Objekt liegt ein fertiges Verkehrswertgutachten vor. */
  | { typ: 'GUTACHTEN_VORHANDEN' }
  /** Haltebedingung: das Girokonto stand seit dem Start der Challenge an keinem Monatsende im Minus. */
  | { typ: 'KONTO_NIE_NEGATIV' }
  /** Haltebedingung: alle Objekte vom Start der Challenge gehören dir noch. */
  | { typ: 'OBJEKT_GEHALTEN' };

export const HALTEBEDINGUNGEN: ReadonlySet<AbschlussBedingung['typ']> = new Set([
  'KONTO_NIE_NEGATIV',
  'OBJEKT_GEHALTEN',
]);

export interface ChallengeKern {
  id: string;
  /** Szenario mit `seedFix` (Pflicht, Seed-Mining). */
  szenario: string;
  /** Spielmonate ab Start, bis die Aufgabe erledigt sein muss. */
  fristMonate: number;
  abschluss: readonly AbschlussBedingung[];
  ironmanErlaubt: boolean;
  /** Kategorien des Rasters, die für diese Challenge zählen; ohne Angabe alle. */
  raster?: readonly RasterId[] | undefined;
}

/** Laufende Challenge im Spielstand (`meta.challenge`). */
export interface ChallengeLauf {
  id: string;
  /** Spielmonat, in dem du übernommen hast (nach dem Vorlauf). */
  start: MonthIndex;
  /** Letzter Monat der Frist (einschließlich). */
  ende: MonthIndex;
  /** Erster Index im Befehlslog, der dir gehört (Befehle des Vorlaufs davor zählen nicht). */
  befehleAb: number;
  /** Objekte beim Start (für `OBJEKT_GEHALTEN`). */
  objekte: readonly string[];
  /** Ironman: kein Rückgängig, keine Checkpoints (04 §4, 03 O-08). */
  ironman: boolean;
  /** Bedingungen der Challenge (Kopie beim Start, damit der Stand ohne Inhaltsdatei auswertbar bleibt). */
  abschluss: readonly AbschlussBedingung[];
  /** Ausgang, sobald er feststeht (Schritt A14); danach zählt kein späterer Befehl mehr. */
  ausgang?: { status: 'ERREICHT' | 'VERFEHLT'; monat: MonthIndex };
}
