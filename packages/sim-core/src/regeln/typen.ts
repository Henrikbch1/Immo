/**
 * Regeln (02 §2.14, Schicht L2): regionales Recht als Daten mit Stichtag, Vorrang und Konfliktmarkierung. Der Kern hält
 * keine Regeldaten; das Web baut `RegelStatisch` aus `@immo/data` und legt sie in die `Welt`.
 */
import type { MonthIndex } from '../kern/kalender.ts';
import type { ParameterStatus } from '../parameter/parameter.ts';

export const REGEL_THEMEN = [
  'kappungsgrenze',
  'mietpreisbremse',
  'kuendigungssperrfrist',
  'umwandlung250',
  'zweckentfremdung',
] as const;
export type RegelThema = (typeof REGEL_THEMEN)[number];

export type RegelEinheit = 'bp' | 'jahre' | 'anzahl' | 'flag';

export interface RegelStatisch {
  id: string;
  thema: RegelThema;
  /** ARS-Präfixe (2, 5, 9 oder 12 Stellen); die leere Zeichenkette gilt überall (Bund). */
  arsPraefixe: readonly string[];
  /** Kappung in bp, Sperrfrist in Jahren, Flags als 1 oder 0. */
  wert: number;
  einheit: RegelEinheit;
  /** Erster Monat, in dem die Regel wirkt. */
  gueltigAb: MonthIndex;
  /** Erster Monat, in dem sie nicht mehr wirkt (exklusiv). */
  gueltigBis?: MonthIndex;
  prio: number;
  /** Rechtsgrundlage und Quelle, Anzeige in der Erklärung. */
  quelle: string;
  status: ParameterStatus;
  /** Datenstand (ISO-Datum). */
  stand: string;
  konflikt?: string;
}

/** `BUND`: Bundesregel, `DEFAULT`: kein Treffer, Rückfall auf den Parameter (Status GESCHÄTZT). */
export type RegelHerkunft = 'REGION' | 'BUND' | 'DEFAULT';

export interface RegelTreffer {
  thema: RegelThema;
  wert: number;
  einheit: RegelEinheit;
  herkunft: RegelHerkunft;
  /** Id der Regel, bei `DEFAULT` die Parameter-Id. */
  regelId: string;
  /** Verweis für die Erklär-Karte: Regel-Id oder Parameter-Id. */
  paramRef: string;
  quelle: string;
  status: ParameterStatus;
  stand: string;
  konflikt?: string;
  /** Eine Zeile für die Erklär-Karte. */
  erklaerung: string;
}
