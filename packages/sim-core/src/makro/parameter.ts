/**
 * Makro-Parameter (02 §2.1, ADR 0009). Startzustand Nov. 2026 laut Plan (Quelle `[WEB→W]`); die AR(1)-Größen
 * (κ, μ, σ) sind Platzhalter bis zur Kalibrierung (Lücken LR-01 Zinsreihe, LR-02 VPI/Mietindex, LR-03 HPI).
 * Raten je Monat in Basispunkten (1 bp = 0,01 %), κ in Basispunkten des Abstands zum Mittelwert je Monat.
 */
import type { Parameter } from '../parameter/parameter.ts';

const STAND = '2026-11';
const START_QUELLE = '02 §2.1 Startzustand Nov. 2026 [WEB→W] (Marktbeobachtung)';

function start(
  id: string,
  titel: string,
  wert: number,
  status: Parameter['status'],
  hinweis: string,
  luecke?: string,
): Parameter {
  return {
    id,
    titel,
    wert,
    einheit: 'bp',
    status,
    quelle: START_QUELLE,
    stand: STAND,
    hinweis,
    ...(luecke ? { luecke } : {}),
  };
}

function platzhalter(id: string, titel: string, wert: number, luecke: string): Parameter {
  return {
    id,
    titel,
    wert,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: 'Platzhalter für AR(1) ohne Regime (02 §2.1, Phase P3), Kalibrierung in P5',
    stand: STAND,
    luecke,
  };
}

const REGIME_QUELLE =
  '02 §2.1 Regime-Modell (Markov, regimeabhängiges AR(1)), Platzhalter bis zur Kalibrierung in Z19';

function regimeWert(
  id: string,
  titel: string,
  wert: number,
  status: Parameter['status'],
  luecke: string | undefined,
  hinweis?: string,
  einheit: Parameter['einheit'] = 'bp',
): Parameter {
  return {
    id,
    titel,
    wert,
    einheit,
    status,
    quelle: REGIME_QUELLE,
    stand: STAND,
    ...(luecke ? { luecke } : {}),
    ...(hinweis ? { hinweis } : {}),
  };
}

/** Z17 T1: Übergangswahrscheinlichkeiten je Monat, Regimeabweichungen, Zins-Preis-Kopplung und Korrelationen. */
type RegimeParameterId =
  | 'macro.regime.p.normalBoom'
  | 'macro.regime.p.normalStress'
  | 'macro.regime.p.boomNormal'
  | 'macro.regime.p.boomStress'
  | 'macro.regime.p.stressNormal'
  | 'macro.regime.p.stressBoom'
  | 'macro.regime.bauzins.boomBp'
  | 'macro.spread.stress_aufschlag'
  | 'macro.regime.vpi.boomBp'
  | 'macro.regime.vpi.stressBp'
  | 'macro.regime.preis.boomBp'
  | 'macro.regime.preis.stressBp'
  | 'macro.regime.miete.stressBp'
  | 'macro.regime.sigmaBoomBp'
  | 'macro.regime.sigmaStressBp'
  | 'macro.preis.beta_zins'
  | 'macro.corr.zinsVpi'
  | 'macro.corr.zinsPreis'
  | 'macro.corr.vpiMiete'
  | 'macro.schock.zins.bp'
  | 'macro.schock.preis.bp'
  | 'macro.schock.inflation.bp'
  | 'macro.schock.zins.dauer'
  | 'macro.schock.preis.dauer'
  | 'macro.schock.inflation.dauer'
  | 'macro.schock.zins.abklingBp'
  | 'macro.schock.preis.abklingBp'
  | 'macro.schock.inflation.abklingBp';

function regimeParameter(): Record<RegimeParameterId, Parameter> {
  const r = (id: string, titel: string, wert: number, luecke: string, hinweis?: string) =>
    [id, regimeWert(id, titel, wert, 'GESCHÄTZT', luecke, hinweis)] as const;
  const d = (id: string, titel: string, wert: number, hinweis?: string) =>
    [id, regimeWert(id, titel, wert, 'DESIGN', undefined, hinweis)] as const;
  const m = (id: string, titel: string, wert: number) =>
    [id, regimeWert(id, titel, wert, 'DESIGN', undefined, undefined, 'monate')] as const;
  return Object.fromEntries([
    r(
      'macro.regime.p.normalBoom',
      'Regime: NORMAL nach BOOM je Monat',
      50,
      'LR-03',
      'Verweildauer NORMAL etwa 7 Jahre',
    ),
    r('macro.regime.p.normalStress', 'Regime: NORMAL nach STRESS je Monat', 70, 'LR-03'),
    r(
      'macro.regime.p.boomNormal',
      'Regime: BOOM nach NORMAL je Monat',
      230,
      'LR-03',
      'Verweildauer BOOM etwa 3 Jahre',
    ),
    r('macro.regime.p.boomStress', 'Regime: BOOM nach STRESS je Monat', 50, 'LR-03'),
    r(
      'macro.regime.p.stressNormal',
      'Regime: STRESS nach NORMAL je Monat',
      450,
      'LR-03',
      'Verweildauer STRESS 1 bis 3 Jahre',
    ),
    r('macro.regime.p.stressBoom', 'Regime: STRESS nach BOOM je Monat', 50, 'LR-03'),
    r('macro.regime.bauzins.boomBp', 'Bauzins-Mittelwert in BOOM, Abweichung', -30, 'LR-01'),
    r(
      'macro.spread.stress_aufschlag',
      'Bank-Aufschlag in STRESS auf den Bauzins-Mittelwert',
      60,
      'LR-01',
      'Spanne 30 bis 120 bp (02 §2.1)',
    ),
    r('macro.regime.vpi.boomBp', 'Inflations-Mittelwert in BOOM, Abweichung', 20, 'LR-02'),
    r('macro.regime.vpi.stressBp', 'Inflations-Mittelwert in STRESS, Abweichung', 60, 'LR-02'),
    r('macro.regime.preis.boomBp', 'Preiswachstum je Monat in BOOM, Abweichung', 30, 'LR-03'),
    r('macro.regime.preis.stressBp', 'Preiswachstum je Monat in STRESS, Abweichung', -55, 'LR-03'),
    r('macro.regime.miete.stressBp', 'Mietwachstum je Monat in STRESS, Abweichung', -5, 'LR-02'),
    r('macro.regime.sigmaBoomBp', 'Streuungsfaktor in BOOM (10 000 = 1,0)', 12_000, 'LR-03'),
    r('macro.regime.sigmaStressBp', 'Streuungsfaktor in STRESS (10 000 = 1,0)', 15_000, 'LR-03'),
    r(
      'macro.preis.beta_zins',
      'Preisindex: Δln P in bp je 100 bp Zinsänderung',
      500,
      'LR-03',
      'Spanne −3 bis −8 % je 100 bp, Modus −5 % (02 §2.1), Vorzeichen negativ im Modell',
    ),
    r('macro.corr.zinsVpi', 'Korrelation der Innovationen Bauzins und Inflation (bp von 1)', 3000, 'LR-01'),
    r('macro.corr.zinsPreis', 'Korrelation der Innovationen Bauzins und Preis (bp von 1)', -4000, 'LR-03'),
    r('macro.corr.vpiMiete', 'Korrelation der Innovationen Inflation und Miete (bp von 1)', 4000, 'LR-02'),
    d(
      'macro.schock.zins.bp',
      'Schock-Katalog: Zinsschock, Stärke',
      200,
      'Katalog `schockOverrides`, Dauer 12 Monate',
    ),
    d(
      'macro.schock.preis.bp',
      'Schock-Katalog: Preiskorrektur, Stärke in Basispunkten des Preisindex',
      -1500,
      'Katalog `schockOverrides`, Dauer 12 Monate',
    ),
    d(
      'macro.schock.inflation.bp',
      'Schock-Katalog: Inflationsschub, Stärke',
      300,
      'Katalog `schockOverrides`, Dauer 6 Monate',
    ),
    m('macro.schock.zins.dauer', 'Schock-Katalog: Zinsschock, Dauer in Monaten', 12),
    m('macro.schock.preis.dauer', 'Schock-Katalog: Preiskorrektur, Dauer in Monaten', 12),
    m('macro.schock.inflation.dauer', 'Schock-Katalog: Inflationsschub, Dauer in Monaten', 6),
    d('macro.schock.zins.abklingBp', 'Schock-Katalog: Zinsschock, Abklingen je Monat nach der Dauer', 1500),
    d(
      'macro.schock.preis.abklingBp',
      'Schock-Katalog: Preiskorrektur, Abklingen je Monat nach der Dauer',
      500,
    ),
    d(
      'macro.schock.inflation.abklingBp',
      'Schock-Katalog: Inflationsschub, Abklingen je Monat nach der Dauer',
      2500,
    ),
  ]) as Record<RegimeParameterId, Parameter>;
}

export const MAKRO_PARAMETER = {
  'macro.start.bauzins10Bp': start(
    'macro.start.bauzins10Bp',
    'Bauzins 10 Jahre effektiv, Start',
    430,
    'GESCHÄTZT',
    'Web-Beleg Nov. 2026, Sicherheit B: Dr. Klein 4,07 % (25.11.), Interhyp 4,26 bis 4,30 %, Oktober 4,42 % (docs/research/20 §B.1, 23). Bundesbank-Monatswert SUD119 für Deutschland nicht abgerufen. Startwert 430 bp liegt in der Spanne 400 bis 450 bp.',
    'LR-01',
  ),
  'macro.start.vpiJahresrateBp': start(
    'macro.start.vpiJahresrateBp',
    'Verbraucherpreise gegenüber Vorjahr, Start',
    280,
    'GESCHÄTZT',
    'Web-Beleg Okt. 2026, Sicherheit A: VPI +2,8 % gegenüber Vorjahr, Nettokaltmiete +1,9 % (docs/research/20 §B.3). Noch nicht im IC-Vault, deshalb nicht BELEGT.',
    'LR-02',
  ),
  'macro.start.preisIdxNat': {
    id: 'macro.start.preisIdxNat',
    titel: 'Nationaler Preisindex, Basis',
    wert: 10_000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '02 §2.1 (Indizes mit Basis 100,00 = 10 000, Ganzzahl)',
    stand: STAND,
  },
  'macro.start.mietIdxNat': {
    id: 'macro.start.mietIdxNat',
    titel: 'Nationaler Mietindex, Basis',
    wert: 10_000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '02 §2.1 (Indizes mit Basis 100,00 = 10 000, Ganzzahl)',
    stand: STAND,
  },
  'macro.start.vpiIdx': {
    id: 'macro.start.vpiIdx',
    titel: 'Verbraucherpreisindex als Niveau, Basis',
    wert: 1_000_000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle:
      'Z9: Niveau des VPI für Indexmieten (§ 557b BGB); Basis 100,0000 = 1 000 000 zum Spielstart, nur Verhältnisse zählen',
    stand: STAND,
  },
  'macro.bauzins.kappaBp': platzhalter(
    'macro.bauzins.kappaBp',
    'Bauzins: Rückkehr zum Mittel je Monat',
    200,
    'LR-01',
  ),
  'macro.bauzins.muBp': platzhalter('macro.bauzins.muBp', 'Bauzins: langfristiger Mittelwert', 400, 'LR-01'),
  'macro.bauzins.sigmaBp': platzhalter('macro.bauzins.sigmaBp', 'Bauzins: Streuung je Monat', 12, 'LR-01'),
  'macro.vpi.kappaBp': platzhalter(
    'macro.vpi.kappaBp',
    'Inflation: Rückkehr zum Mittel je Monat',
    500,
    'LR-02',
  ),
  'macro.vpi.muBp': platzhalter('macro.vpi.muBp', 'Inflation: langfristiger Mittelwert', 200, 'LR-02'),
  'macro.vpi.sigmaBp': platzhalter('macro.vpi.sigmaBp', 'Inflation: Streuung je Monat', 15, 'LR-02'),
  'macro.preis.muBp': platzhalter('macro.preis.muBp', 'Preisindex: Wachstum je Monat', 25, 'LR-03'),
  'macro.preis.sigmaBp': platzhalter('macro.preis.sigmaBp', 'Preisindex: Streuung je Monat', 40, 'LR-03'),
  'macro.miete.muBp': platzhalter('macro.miete.muBp', 'Mietindex: Wachstum je Monat', 15, 'LR-02'),
  'macro.miete.sigmaBp': platzhalter('macro.miete.sigmaBp', 'Mietindex: Streuung je Monat', 10, 'LR-02'),
  ...regimeParameter(),
  'macro.replay.stressAnstiegBp': {
    id: 'macro.replay.stressAnstiegBp',
    titel: 'Replay: Zinsanstieg in 12 Monaten, ab dem das Regime STRESS gilt',
    wert: 100,
    einheit: 'bp',
    status: 'DESIGN',
    quelle:
      'Z19 T2: Regime im Replay aus den Reihen abgeleitet (nie sichtbar, INV-37); Schwelle gesetzt, keine Statistik',
    stand: '2026-12-14',
  },
  'macro.replay.boomPreisBp': {
    id: 'macro.replay.boomPreisBp',
    titel: 'Replay: Preisanstieg in 12 Monaten, ab dem das Regime BOOM gilt',
    wert: 800,
    einheit: 'bp',
    status: 'DESIGN',
    quelle:
      'Z19 T2: Regime im Replay aus den Reihen abgeleitet (nie sichtbar, INV-37); Schwelle gesetzt, keine Statistik',
    stand: '2026-12-14',
  },
} satisfies Record<string, Parameter>;

export type MakroParameterId = keyof typeof MAKRO_PARAMETER;

/** Zahlen des Makromodells, entkoppelt von der Registry (Tests können sie überschreiben). */
export interface MakroParameter {
  start: {
    bauzins10Bp: number;
    vpiJahresrateBp: number;
    preisIdxNat: number;
    mietIdxNat: number;
    vpiIdx: number;
  };
  bauzins: { kappaBp: number; muBp: number; sigmaBp: number };
  vpi: { kappaBp: number; muBp: number; sigmaBp: number };
  preis: { muBp: number; sigmaBp: number };
  miete: { muBp: number; sigmaBp: number };
  /** Z19: Schwellen für das Regime im Replay. */
  replay: { stressAnstiegBp: number; boomPreisBp: number };
  regime: RegimeParameter;
}

/** Z17: Regime-Modell. Alle Abweichungen in bp je Monat zum Basismittelwert, `p` je Monat in bp. */
export interface RegimeParameter {
  p: {
    normalBoom: number;
    normalStress: number;
    boomNormal: number;
    boomStress: number;
    stressNormal: number;
    stressBoom: number;
  };
  bauzinsBoomBp: number;
  spreadStressBp: number;
  vpiBoomBp: number;
  vpiStressBp: number;
  preisBoomBp: number;
  preisStressBp: number;
  mieteStressBp: number;
  sigmaBoomBp: number;
  sigmaStressBp: number;
  betaZinsBp: number;
  corr: { zinsVpi: number; zinsPreis: number; vpiMiete: number };
  schock: {
    zinsBp: number;
    preisBp: number;
    inflationBp: number;
    dauer: { zins: number; preis: number; inflation: number };
    abklingBp: { zins: number; preis: number; inflation: number };
  };
}

/** Die Parameter aus der Registry. */
export function makroParameter(): MakroParameter {
  const w = (id: MakroParameterId) => MAKRO_PARAMETER[id].wert;
  return {
    start: {
      bauzins10Bp: w('macro.start.bauzins10Bp'),
      vpiJahresrateBp: w('macro.start.vpiJahresrateBp'),
      preisIdxNat: w('macro.start.preisIdxNat'),
      mietIdxNat: w('macro.start.mietIdxNat'),
      vpiIdx: w('macro.start.vpiIdx'),
    },
    bauzins: {
      kappaBp: w('macro.bauzins.kappaBp'),
      muBp: w('macro.bauzins.muBp'),
      sigmaBp: w('macro.bauzins.sigmaBp'),
    },
    vpi: { kappaBp: w('macro.vpi.kappaBp'), muBp: w('macro.vpi.muBp'), sigmaBp: w('macro.vpi.sigmaBp') },
    preis: { muBp: w('macro.preis.muBp'), sigmaBp: w('macro.preis.sigmaBp') },
    miete: { muBp: w('macro.miete.muBp'), sigmaBp: w('macro.miete.sigmaBp') },
    replay: {
      stressAnstiegBp: w('macro.replay.stressAnstiegBp'),
      boomPreisBp: w('macro.replay.boomPreisBp'),
    },
    regime: {
      p: {
        normalBoom: w('macro.regime.p.normalBoom'),
        normalStress: w('macro.regime.p.normalStress'),
        boomNormal: w('macro.regime.p.boomNormal'),
        boomStress: w('macro.regime.p.boomStress'),
        stressNormal: w('macro.regime.p.stressNormal'),
        stressBoom: w('macro.regime.p.stressBoom'),
      },
      bauzinsBoomBp: w('macro.regime.bauzins.boomBp'),
      spreadStressBp: w('macro.spread.stress_aufschlag'),
      vpiBoomBp: w('macro.regime.vpi.boomBp'),
      vpiStressBp: w('macro.regime.vpi.stressBp'),
      preisBoomBp: w('macro.regime.preis.boomBp'),
      preisStressBp: w('macro.regime.preis.stressBp'),
      mieteStressBp: w('macro.regime.miete.stressBp'),
      sigmaBoomBp: w('macro.regime.sigmaBoomBp'),
      sigmaStressBp: w('macro.regime.sigmaStressBp'),
      betaZinsBp: w('macro.preis.beta_zins'),
      corr: {
        zinsVpi: w('macro.corr.zinsVpi'),
        zinsPreis: w('macro.corr.zinsPreis'),
        vpiMiete: w('macro.corr.vpiMiete'),
      },
      schock: {
        zinsBp: w('macro.schock.zins.bp'),
        preisBp: w('macro.schock.preis.bp'),
        inflationBp: w('macro.schock.inflation.bp'),
        dauer: {
          zins: w('macro.schock.zins.dauer'),
          preis: w('macro.schock.preis.dauer'),
          inflation: w('macro.schock.inflation.dauer'),
        },
        abklingBp: {
          zins: w('macro.schock.zins.abklingBp'),
          preis: w('macro.schock.preis.abklingBp'),
          inflation: w('macro.schock.inflation.abklingBp'),
        },
      },
    },
  };
}
