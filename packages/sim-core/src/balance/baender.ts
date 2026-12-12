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
  metrik:
    | 'mehrwertBp.p10'
    | 'mehrwertBp.p50'
    | 'mehrwertBp.p90'
    | 'objekte.p90'
    | 'schuldenCent.p90'
    | 'invariantenVerletzt';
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
  {
    id: 'R-03 Halten ist kein Selbstmord (Median)',
    strategie: 'buy-hold-etw',
    metrik: 'mehrwertBp.p50',
    min: 0,
    quelle:
      '02 §3.1 R-03: Kaufen und Halten einer ETW liegt im Median nicht unter Nichtstun (Zeitraum 15 Jahre, Nightly)',
    status: 'DESIGN',
    blockiert: true,
  },
  {
    id: 'R-03 Halten ist kein Selbstmord (P10)',
    strategie: 'buy-hold-etw',
    metrik: 'mehrwertBp.p10',
    min: -10_000,
    quelle:
      '02 §3.1 R-03: auch im schlechten Zehntel der Läufe bleibt der Verlust unter dem eingesetzten Eigenkapital',
    status: 'DESIGN',
    blockiert: true,
  },
  {
    id: 'INV-30 Survivorship vorsichtig',
    strategie: 'vorsichtig',
    metrik: 'mehrwertBp.p10',
    min: -10_000,
    quelle:
      '02 §4.2 INV-30: die vorsichtige Strategie verliert im schlechten Zehntel nie mehr als das Eigenkapital; Platzhalter DESIGN (Zeile 1440), nie zur Zieloptimierung verändern',
    status: 'DESIGN',
    blockiert: false,
  },
  {
    id: 'INV-30 Survivorship streuung',
    strategie: 'streuung',
    metrik: 'mehrwertBp.p10',
    min: -10_000,
    quelle: '02 §4.2 INV-30: wie vorsichtig, bei höherem Hebel; Platzhalter DESIGN',
    status: 'DESIGN',
    blockiert: false,
  },
  ...(
    [
      'flip',
      'buy-hold-etw',
      'hochhebel',
      'nichtstun-dann-kaufen',
      'vorsichtig',
      'streuung',
      'mfh-klumpen',
      'zufall',
    ] as const
  ).map(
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
    case 'mehrwertBp.p10':
      return a.mehrwertBp.p10;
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

export interface VergleichsPruefung {
  id: string;
  ok: boolean;
  text: string;
  quelle: string;
  blockiert: boolean;
}

/**
 * Vergleichsband S3 (02 §4.2): Das Klumpenrisiko muss sich zeigen. Im schlechten Zehntel verliert `mfh-klumpen` mehr als
 * `streuung`. Nur eine Warnung, DESIGN; zwei Strategien gehören zu keinem einzelnen Band.
 */
export function pruefeKlumpen(klumpen: Aggregat, streuung: Aggregat): VergleichsPruefung {
  const ok = klumpen.mehrwertBp.p10 < streuung.mehrwertBp.p10;
  return {
    id: 'S3 Klumpen verliert stärker als Streuung',
    ok,
    text: `P10 mfh-klumpen ${klumpen.mehrwertBp.p10} bp, streuung ${streuung.mehrwertBp.p10} bp (Klumpen muss darunter liegen)`,
    quelle: '02 §4.2 S3, DESIGN',
    blockiert: false,
  };
}
