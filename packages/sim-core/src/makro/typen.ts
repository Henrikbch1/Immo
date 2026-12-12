/**
 * Makro-Zustand (02 §2.1). Startzustand und Pfad: `logik.ts`, Parameter: `parameter.ts`.
 */
import type { Bp } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/** Marktregime (Markov-Kette im Monatstakt). Nie direkt in der Spieler-Sicht (INV-37), nur als Indikatoren in Nachrichten. */
export type Regime = 'NORMAL' | 'BOOM' | 'STRESS';

/** Variablen, auf die ein Override wirken kann. */
export type MakroVar = 'bauzins10' | 'vpiRate' | 'preisIdx' | 'mietIdx';

/**
 * Szenario- oder Stresstest-Eingriff (02 §2.1, Overrides sind Daten). Sie wirken nach dem Modellschritt.
 * `ADD`: `wert` wird gleichmäßig über `dauer` Monate ab `ab` addiert (Zins und Rate in bp, Indizes in Indexpunkten).
 * `MUL`: `wert` ist ein Faktor in bp (10 000 = unverändert), der Unterschied wirkt wie ein `ADD` im ersten Monat.
 * `SET`: die Variable wird `dauer` Monate lang auf `wert` gesetzt. `abklingBp`: Anteil der bisherigen Wirkung (ADD, MUL),
 * der nach Ablauf der Dauer je Monat zurückgenommen wird; die Mittelwertrückkehr des Modells wirkt zusätzlich.
 */
export interface MakroOverride {
  var: MakroVar;
  op: 'SET' | 'ADD' | 'MUL';
  wert: number;
  ab: MonthIndex;
  dauer: number;
  abklingBp: number;
  /** Bisher angewendete Wirkung (vom Kern geführt). */
  wirkung?: number;
}

export interface MakroZustand {
  bauzins10Bp: Bp;
  vpiJahresrateBp: Bp;
  /** Nationaler Preisindex, Basis = Startwert. */
  preisIdxNat: number;
  /** Nationaler Mietindex, Basis = Startwert. */
  mietIdxNat: number;
  /**
   * Verbraucherpreisindex als Niveau, Basis 1 000 000 = Spielstart (Z9, für Indexmieten § 557b). Fehlt in Spielständen vor
   * Z9; dann beginnt das Niveau beim nächsten Monatswechsel bei der Basis.
   */
  vpiIdx?: number;
  /** Z17: Regime und Monate darin. Fehlt in älteren Ständen: NORMAL, Dauer 0. */
  regime?: Regime;
  regimeDauer?: number;
  /** Z17: laufende Overrides (Szenarien, Stresstest). */
  overrides?: MakroOverride[];
}
