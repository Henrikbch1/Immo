/**
 * Plausibilitätsbänder des Harness (02 §4.2): je Band Metrik, Grenze, Quelle und Status. Verletzung von R-01 und R-02 blockiert
 * (Regression), die übrigen Bänder warnen nur. Grenzen ohne Quelle sind DESIGN mit Begründung. Bänder stehen hier als typgeprüfte
 * Konstante (ein Ort für CLI und Test) statt als YAML-Datei.
 */
import type { Aggregat } from './harness.ts';
import type { StrategieId } from './strategien.ts';

export interface Band {
  id: string;
  strategie: StrategieId;
  metrik: 'mehrwertBp.p50' | 'mehrwertBp.p90' | 'objekte.p90' | 'schuldenCent.p90' | 'invariantenVerletzt';
  min?: number;
  max?: number;
  quelle: string;
  status: 'BELEGT' | 'ABGELEITET' | 'GESCHÄTZT' | 'DESIGN';
  /** true: Verletzung blockiert (Regression R-01 bis R-10), sonst nur Warnung. */
  blockiert: boolean;
}

export const BAENDER: readonly Band[] = [
  {
    id: 'R-01 Median',
    strategie: 'flip',
    metrik: 'mehrwertBp.p50',
    max: 0,
    quelle: '02 §3.1 R-01: Median-Netto des Flips höchstens 0',
    status: 'DESIGN',
    blockiert: true,
  },
  {
    id: 'R-01 P90',
    strategie: 'flip',
    metrik: 'mehrwertBp.p90',
    max: 500,
    quelle:
      '02 §3.1 R-01: P90 höchstens x % des Eigenkapitals; x = 5 % ist DESIGN (Marktglück darf einzelne Läufe heben, nie systematisch)',
    status: 'DESIGN',
    blockiert: true,
  },
  {
    id: 'R-02 Kaufserie endet',
    strategie: 'hochhebel',
    metrik: 'objekte.p90',
    max: 40,
    quelle:
      '02 §3.1 R-02: die Kaufserie endet (Prototyp: 23 Objekte ohne Grenze); höchstens die Obergrenze des Bots von 40',
    status: 'DESIGN',
    blockiert: true,
  },
  {
    id: 'R-02 Kaufserie endet (Nichtstun, dann Kaufen)',
    strategie: 'nichtstun-dann-kaufen',
    metrik: 'objekte.p90',
    max: 40,
    quelle: '02 §3.1 R-02: Strategie „Nichtstun 4 J., dann Dauerkauf“',
    status: 'DESIGN',
    blockiert: true,
  },
  ...(['flip', 'buy-hold-etw', 'hochhebel', 'nichtstun-dann-kaufen'] as const).map(
    (strategie): Band => ({
      id: `Invarianten ${strategie}`,
      strategie,
      metrik: 'invariantenVerletzt',
      max: 0,
      quelle: 'Invarianten der Engines (`pruefeInvarianten`) gelten in jedem Lauf',
      status: 'DESIGN',
      blockiert: true,
    }),
  ),
];

export interface BandPruefung {
  band: Band;
  ok: boolean;
  wert: number;
  text: string;
}

function wertVon(a: Aggregat, m: Band['metrik']): number {
  switch (m) {
    case 'mehrwertBp.p50':
      return a.mehrwertBp.p50;
    case 'mehrwertBp.p90':
      return a.mehrwertBp.p90;
    case 'objekte.p90':
      return a.objekte.p90;
    case 'schuldenCent.p90':
      return a.schuldenCent.p90;
    case 'invariantenVerletzt':
      return a.invariantenVerletzt;
  }
}

/** Prüft ein Aggregat gegen die Bänder seiner Strategie. */
export function pruefeBaender(a: Aggregat, baender: readonly Band[] = BAENDER): BandPruefung[] {
  return baender
    .filter((b) => b.strategie === a.strategie)
    .map((band) => {
      const wert = wertVon(a, band.metrik);
      const ok = (band.min === undefined || wert >= band.min) && (band.max === undefined || wert <= band.max);
      const grenze =
        `${band.min !== undefined ? `min ${band.min} ` : ''}${band.max !== undefined ? `max ${band.max}` : ''}`.trim();
      return { band, ok, wert, text: `${band.metrik} = ${wert} (${grenze})` };
    });
}
