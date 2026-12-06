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
  };
}
