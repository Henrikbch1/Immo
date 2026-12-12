/**
 * Parameter des Regionalmarkts v1 (02 §2.2, ADR 0009). Spannen je Lageklasse nach 02 §2.2 und 13 §2; die
 * Zahlenwerte sind Annahmen (GESCHÄTZT, bis GREIX/HPI-Städte ausgewertet sind, LR-05 bis LR-08), Schwellen DESIGN.
 * Alle Raten in Basispunkten (10.000 = 1,0), sofern der Titel nichts anderes sagt.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import type { Lageklasse } from '../welt/typen.ts';
import type { MarktPhase } from './typen.ts';

const QUELLE = '02 §2.2 (Spannen), 13 §2; Zahlenwert Annahme Z6';
const STAND = '2026-12-04';
const LAGEKLASSEN: readonly Lageklasse[] = ['A', 'B', 'C', 'D'];
const PHASEN: readonly MarktPhase[] = ['ERHOLUNG', 'BOOM', 'UEBERHITZUNG', 'KORREKTUR', 'TAL'];

type KlassenPraefix =
  | 'region.beta'
  | 'region.trend'
  | 'region.vstar'
  | 'region.sigma_eta'
  | 'region.start.leerstand';

export type RegionParameterId =
  | `${KlassenPraefix}.${Lageklasse}`
  | `region.druck.${MarktPhase}`
  | 'region.theta'
  | 'region.a_m'
  | 'region.c_rev'
  | 'region.c_nachfrage'
  | 'region.druck.tempo'
  | 'region.phase.schwelle.boom'
  | 'region.phase.schwelle.ueberhitzung'
  | 'region.phase.schwelle.korrektur'
  | 'region.phase.schwelle.erholung'
  | 'region.phase.schwelle.hysterese'
  | 'region.kippt.verzug'
  | 'region.faktor.min'
  | 'region.faktor.max'
  | 'region.leerstand.max'
  | 'region.lageklasse.regel.A'
  | 'region.lageklasse.regel.B'
  | 'region.lageklasse.regel.C';

function p(
  id: string,
  titel: string,
  wert: number,
  status: ParameterStatus,
  hinweis?: string,
  einheit: Parameter['einheit'] = 'bp',
  luecke = 'LR-05',
): Parameter {
  return {
    id,
    titel,
    wert,
    einheit,
    status,
    quelle: QUELLE,
    stand: STAND,
    ...(hinweis ? { hinweis } : {}),
    ...(status === 'GESCHÄTZT' ? { luecke } : {}),
  };
}

function jeKlasse(
  praefix: KlassenPraefix,
  titel: string,
  werte: Record<Lageklasse, number>,
  status: ParameterStatus,
  hinweis: string,
  luecke?: string,
): [string, Parameter][] {
  return LAGEKLASSEN.map((k) => [
    `${praefix}.${k}`,
    p(`${praefix}.${k}`, `${titel} ${k}`, werte[k], status, hinweis, 'bp', luecke),
  ]);
}

const DRUCK_ZIEL: Record<MarktPhase, number> = {
  ERHOLUNG: 3_000,
  BOOM: 1_500,
  UEBERHITZUNG: 1_000,
  KORREKTUR: 6_000,
  TAL: 7_000,
};

const EINZELN: [string, Parameter][] = [
  [
    'region.theta',
    p(
      'region.theta',
      'Rückkehr des Preises bei Leerstandsabweichung θ',
      500,
      'GESCHÄTZT',
      'ΔlnP je Monat = θ × (v* − v); v als Anteil, 10.000 = 1,0.',
    ),
  ],
  [
    'region.a_m',
    p(
      'region.a_m',
      'Mietreaktion auf Leerstandsabweichung a_m',
      500,
      'GESCHÄTZT',
      'Mietänderung je Monat = a_m × (v* − v) + Inflation/12 (02 §2.2).',
    ),
  ],
  [
    'region.c_rev',
    p(
      'region.c_rev',
      'Rückkehr des Leerstands zu v* je Monat',
      500,
      'DESIGN',
      'v1 ersetzt die Fertigstellungs-Bilanz (LR-06) durch Rückkehr plus Nachfragesog.',
    ),
  ],
  [
    'region.c_nachfrage',
    p(
      'region.c_nachfrage',
      'Nachfragesog: Leerstandsabbau je nationalem Preiszuwachs',
      2_000,
      'DESIGN',
      'Leerstandsänderung = −c × ΔlnP_nat.',
    ),
  ],
  ['region.druck.tempo', p('region.druck.tempo', 'Anpassung des Angebotsdrucks je Monat', 2_000, 'DESIGN')],
  [
    'region.phase.schwelle.boom',
    p(
      'region.phase.schwelle.boom',
      'Phase: Preistrend je Jahr ab BOOM',
      300,
      'DESIGN',
      'Trend = 12 × erwartete Monatsänderung ohne Schock.',
    ),
  ],
  [
    'region.phase.schwelle.ueberhitzung',
    p('region.phase.schwelle.ueberhitzung', 'Phase: Preistrend je Jahr ab UEBERHITZUNG', 800, 'DESIGN'),
  ],
  [
    'region.phase.schwelle.korrektur',
    p(
      'region.phase.schwelle.korrektur',
      'Phase: Preistrend je Jahr, unter dem KORREKTUR beginnt',
      -200,
      'DESIGN',
    ),
  ],
  [
    'region.phase.schwelle.erholung',
    p('region.phase.schwelle.erholung', 'Phase: Preistrend je Jahr ab ERHOLUNG', 100, 'DESIGN'),
  ],
  [
    'region.phase.schwelle.hysterese',
    p(
      'region.phase.schwelle.hysterese',
      'Phase: Hysterese gegen Hin- und Herspringen',
      200,
      'DESIGN',
      'v1 ohne Zinsänderung und Momentum-Historie (P5, 02 §2.2).',
    ),
  ],
  [
    'region.kippt.verzug',
    p(
      'region.kippt.verzug',
      'Monate, bis ein Phasenwechsel als Zeitungsmeldung erscheint („Region kippt“)',
      2,
      'DESIGN',
      'Die Presse bemerkt einen Wechsel verzögert (02 §2.2, Ereignisse); der Spieler erfährt ihn nicht am Tag des Wechsels.',
    ),
  ],
  [
    'region.faktor.min',
    p(
      'region.faktor.min',
      'Kaufpreisfaktor, Untergrenze (×100)',
      500,
      'DESIGN',
      'Test in 02 §2.2: kein Kreis mit F < 5.',
      'faktor_x100',
    ),
  ],
  [
    'region.faktor.max',
    p(
      'region.faktor.max',
      'Kaufpreisfaktor, Obergrenze (×100)',
      6_000,
      'DESIGN',
      'Test in 02 §2.2: kein Kreis mit F > 60.',
      'faktor_x100',
    ),
  ],
  [
    'region.leerstand.max',
    p('region.leerstand.max', 'Leerstand, Obergrenze', 2_500, 'DESIGN', 'Test: v ∈ [0, 25 %].'),
  ],
  [
    'region.lageklasse.regel.A',
    p(
      'region.lageklasse.regel.A',
      'Lageklasse A ab Einwohnern',
      500_000,
      'DESIGN',
      '≥ 500.000 EW → A-ähnlich (02 §2.2).',
      'einwohner',
    ),
  ],
  [
    'region.lageklasse.regel.B',
    p(
      'region.lageklasse.regel.B',
      'Lageklasse B ab Einwohnern (mit DEGURBA 1)',
      100_000,
      'DESIGN',
      '100.000 bis 499.999 EW und DEGURBA 1 → B; ohne DEGURBA 1 → C (Annahme).',
      'einwohner',
    ),
  ],
  [
    'region.lageklasse.regel.C',
    p(
      'region.lageklasse.regel.C',
      'Lageklasse C ab Einwohnern',
      20_000,
      'DESIGN',
      '20.000 bis 99.999 EW → C, darunter D.',
      'einwohner',
    ),
  ],
];

export const REGION_PARAMETER = Object.fromEntries([
  ...jeKlasse(
    'region.beta',
    'Zyklus-Beta (Reaktion auf nationalen Preispfad), Lageklasse',
    { A: 11_000, B: 10_500, C: 8_000, D: 6_000 },
    'GESCHÄTZT',
    '10.000 = 1,0. A/B über 1, C/D 0,6 bis 1 (02 §2.2 [GES]).',
  ),
  ...jeKlasse(
    'region.trend',
    'Trendterm a_k je Jahr (Bevölkerung/Haushalte), Lageklasse',
    { A: 100, B: 50, C: 0, D: -100 },
    'GESCHÄTZT',
    'Basispunkte je Jahr; Haushalte Bund +0,58 %/J. (13 §2.1), regional LR-07.',
    'LR-07',
  ),
  ...jeKlasse(
    'region.vstar',
    'Gleichgewichts-Leerstand v*, Lageklasse',
    { A: 200, B: 300, C: 500, D: 800 },
    'GESCHÄTZT',
    'Zielwert der Rückkehr; regionale Werte LR-06.',
    'LR-06',
  ),
  ...jeKlasse(
    'region.start.leerstand',
    'Startleerstand Nov. 2026, Lageklasse',
    { A: 200, B: 300, C: 500, D: 800 },
    'GESCHÄTZT',
    'Bis regionale Leerstandsdaten vorliegen (LR-06) gleich dem Gleichgewicht v*.',
    'LR-06',
  ),
  ...jeKlasse(
    'region.sigma_eta',
    'Streuung σ_η des Preis-Schocks je Monat (Δln), Lageklasse',
    { A: 30, B: 40, C: 55, D: 70 },
    'GESCHÄTZT',
    'In kleinen Kreisen größer (02 §2.2). v1: Schock je Monat unabhängig (kein AR(1)).',
  ),
  ...PHASEN.map((ph): [string, Parameter] => [
    `region.druck.${ph}`,
    p(
      `region.druck.${ph}`,
      `Angebotsdruck-Zielwert in Phase ${ph}`,
      DRUCK_ZIEL[ph],
      'DESIGN',
      'Steigt in KORREKTUR/TAL, sinkt im BOOM (02 §2.2).',
    ),
  ]),
  ...EINZELN,
]) as Record<RegionParameterId, Parameter>;

/** Werte für die Engine, aus der Registry gelesen und je Lageklasse gebündelt. */
export interface RegionParameter {
  /** Zyklus-Beta als Faktor (1,0 = Gleichlauf). */
  beta: Record<Lageklasse, number>;
  /** Trend a_k je Monat, Basispunkte. */
  trendMonatBp: Record<Lageklasse, number>;
  vstarBp: Record<Lageklasse, number>;
  startLeerstandBp: Record<Lageklasse, number>;
  sigmaEtaBp: Record<Lageklasse, number>;
  thetaBp: number;
  aMBp: number;
  cRevBp: number;
  cNachfrageBp: number;
  druckBp: Record<MarktPhase, number>;
  druckTempoBp: number;
  schwelleBoomBp: number;
  schwelleUeberhitzungBp: number;
  schwelleKorrekturBp: number;
  schwelleErholungBp: number;
  hystereseBp: number;
  kipptVerzugMonate: number;
  faktorMinX100: number;
  faktorMaxX100: number;
  leerstandMaxBp: number;
  ewA: number;
  ewB: number;
  ewC: number;
}

function wert(id: RegionParameterId): number {
  return REGION_PARAMETER[id].wert;
}

function klassen(praefix: KlassenPraefix, teiler = 1): Record<Lageklasse, number> {
  const g = (k: Lageklasse) => wert(`${praefix}.${k}`) / teiler;
  return { A: g('A'), B: g('B'), C: g('C'), D: g('D') };
}

/** Parameter des Regionalmarkts aus der Registry. */
export function regionParameter(): RegionParameter {
  return {
    beta: klassen('region.beta', 10_000),
    trendMonatBp: klassen('region.trend', 12),
    vstarBp: klassen('region.vstar'),
    startLeerstandBp: klassen('region.start.leerstand'),
    sigmaEtaBp: klassen('region.sigma_eta'),
    thetaBp: wert('region.theta'),
    aMBp: wert('region.a_m'),
    cRevBp: wert('region.c_rev'),
    cNachfrageBp: wert('region.c_nachfrage'),
    druckBp: {
      ERHOLUNG: wert('region.druck.ERHOLUNG'),
      BOOM: wert('region.druck.BOOM'),
      UEBERHITZUNG: wert('region.druck.UEBERHITZUNG'),
      KORREKTUR: wert('region.druck.KORREKTUR'),
      TAL: wert('region.druck.TAL'),
    },
    druckTempoBp: wert('region.druck.tempo'),
    schwelleBoomBp: wert('region.phase.schwelle.boom'),
    schwelleUeberhitzungBp: wert('region.phase.schwelle.ueberhitzung'),
    schwelleKorrekturBp: wert('region.phase.schwelle.korrektur'),
    schwelleErholungBp: wert('region.phase.schwelle.erholung'),
    hystereseBp: wert('region.phase.schwelle.hysterese'),
    kipptVerzugMonate: wert('region.kippt.verzug'),
    faktorMinX100: wert('region.faktor.min'),
    faktorMaxX100: wert('region.faktor.max'),
    leerstandMaxBp: wert('region.leerstand.max'),
    ewA: wert('region.lageklasse.regel.A'),
    ewB: wert('region.lageklasse.regel.B'),
    ewC: wert('region.lageklasse.regel.C'),
  };
}
