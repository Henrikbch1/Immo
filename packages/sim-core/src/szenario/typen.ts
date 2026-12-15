/**
 * Szenario (02 §2.1, Z18): das geprüfte Objekt, mit dem der Kern ein Spiel startet. Die Datei und ihr zod-Schema liegen
 * in `@immo/data`; der Kern kennt das Paket nicht und verlangt nur diese Form (strukturell gleich, Test in `@immo/content`).
 */

import type { SchockTyp } from '../makro/schocks.ts';
import type { MakroVar, Regime } from '../makro/typen.ts';
import type { Ersatz } from '../regeln/jahrgang.ts';
import type { Hilfestufe } from '../speichern/spielstand.ts';
import type { StartprofilId } from '../spieler/startprofile.ts';
import type { RasterId } from '../wertung/raster.ts';

export interface SzenarioOverrideDatei {
  var: MakroVar;
  op: 'SET' | 'ADD' | 'MUL';
  wert: number;
  /** JJJJ-MM */
  ab: string;
  dauer: number;
  abklingBp: number;
}

export interface SzenarioSchockDatei {
  typ: SchockTyp;
  ab: string;
  staerkeBp?: number | undefined;
}

export interface SzenarioDaten {
  id: string;
  schema: 1;
  titel: string;
  lernziele: readonly string[];
  start: string;
  ende: string;
  modus: 'HISTORISCH' | 'MODELL' | 'GEMISCHT';
  makro: {
    replayBis?: string | undefined;
    regimeStart?: Regime | undefined;
    overrides: readonly SzenarioOverrideDatei[];
    schocks: readonly SzenarioSchockDatei[];
  };
  regeln: { jahrgangStart: string; politik: readonly string[]; ersatz?: readonly Ersatz[] | undefined };
  startprofil: StartprofilId;
  bank: 'A' | 'B' | 'AUTO';
  ereignisse: { filter: readonly string[]; dichte: 'NIEDRIG' | 'NORMAL' | 'HOCH' };
  sichtbarkeit: { blindmodus: boolean };
  hilfestufe?: Hilfestufe | undefined;
  seedFix?: string | undefined;
  /** Z21: Szenario-Bewertung, welche Kategorien des Rasters zählen (02 §2.18). */
  bewertung?: { raster: readonly RasterId[] } | undefined;
}

/**
 * START: ein Modell-Szenario startet nur im Spielstart (Nov. 2026). DATEN: historische Reihen fehlen für den Zeitraum.
 * REGELSTAND: Rechtsjahrgang passt nicht oder ein Bereich fehlt ohne erklärten Ersatz. EREIGNISSE: Filter und Dichte sind
 * noch nicht steuerbar.
 */
export type SzenarioFehlerCode = 'START' | 'DATEN' | 'REGELSTAND' | 'EREIGNISSE';

export class SzenarioFehler extends Error {
  readonly code: SzenarioFehlerCode;
  /** Je Lücke ein Satz für den Leerzustand (Z19: was fehlt und seit wann). */
  readonly details: readonly string[];
  constructor(code: SzenarioFehlerCode, text: string, details: readonly string[] = []) {
    super(text);
    this.name = 'SzenarioFehler';
    this.code = code;
    this.details = details;
  }
}
