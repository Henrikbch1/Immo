/**
 * Parameter des Wertkerns (02 §2.16, ADR 0009). Struktur nach ImmoWertV als Orientierung (Vergleich und Ertrag),
 * Zahlenwerte GESCHÄTZT bis Liegenschaftszinsen der Gutachterausschüsse ausgewertet sind (LR-52); ω und
 * Baujahresklassen DESIGN.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import type { Lageklasse } from '../welt/typen.ts';

const QUELLE = '02 §2.16 (Struktur, ω ETW 0,7); Zahlenwert Annahme Z6';
const STAND = '2026-12-04';
const LUECKE = 'LR-52';

export const BAUJAHRKLASSEN = ['ALTBAU', 'NACHKRIEG', 'MODERN', 'JUNG'] as const;
export type Baujahrklasse = (typeof BAUJAHRKLASSEN)[number];
const ZUSTAENDE = ['GUT', 'MITTEL', 'SCHLECHT'] as const;
const LAGEKLASSEN: readonly Lageklasse[] = ['A', 'B', 'C', 'D'];

export type BewertungParameterId =
  | 'val.omega.ETW'
  | 'val.omega.MFH'
  | 'val.vergleich.mfhFaktor'
  | `val.liegenschaftszins.${Lageklasse}`
  | 'val.bewirtschaftung'
  | `val.alter.${Baujahrklasse}`
  | `val.stau.${(typeof ZUSTAENDE)[number]}`
  | 'val.baujahr.grenze.nachkrieg'
  | 'val.baujahr.grenze.modern'
  | 'val.baujahr.grenze.jung'
  | 'val.untergrenze'
  | 'val.gutachter.sigma'
  | 'val.gutachter.genauigkeitFaktor'
  | 'val.gutachter.honorar'
  | 'val.gutachter.dauer'
  | 'val.gutachter.gueltigkeit'
  | 'val.sicht.band.ohneWissen'
  | 'val.sicht.band.geprueft';

function p(
  id: BewertungParameterId,
  titel: string,
  wert: number,
  status: ParameterStatus,
  einheit: Parameter['einheit'] = 'bp',
  hinweis?: string,
): [BewertungParameterId, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: QUELLE,
      stand: STAND,
      ...(hinweis ? { hinweis } : {}),
      ...(status === 'GESCHÄTZT' ? { luecke: LUECKE } : {}),
    },
  ];
}

const LZ: Record<Lageklasse, number> = { A: 350, B: 400, C: 450, D: 500 };
const ALTER: Record<Baujahrklasse, number> = {
  ALTBAU: 10_200,
  NACHKRIEG: 9_300,
  MODERN: 9_800,
  JUNG: 11_800,
};
const STAU: Record<(typeof ZUSTAENDE)[number], number> = { GUT: 0, MITTEL: 8_000, SCHLECHT: 35_000 };

export const BEWERTUNG_PARAMETER = Object.fromEntries([
  p('val.omega.ETW', 'Gewicht des Vergleichswerts ω (ETW)', 7_000, 'DESIGN'),
  p(
    'val.omega.MFH',
    'Gewicht des Vergleichswerts ω (MFH): Spielgewicht: beim Mehrfamilienhaus zählt der Ertrag mehr als der Vergleichswert',
    3_000,
    'DESIGN',
    'bp',
    '02 §2.16: ω ETW 0,7, MFH 0,3.',
  ),
  p(
    'val.vergleich.mfhFaktor',
    'Vergleichswert je m² eines MFH im Verhältnis zum ETW-Preis der Region',
    8_500,
    'GESCHÄTZT',
    'bp',
    'Annahme: Mehrfamilienhäuser liegen je m² Wohnfläche unter dem ETW-Niveau; kein Beleg im Vault (LR-83).',
  ),
  ...LAGEKLASSEN.map((k) =>
    p(`val.liegenschaftszins.${k}`, `Liegenschaftszins Lageklasse ${k}`, LZ[k], 'GESCHÄTZT'),
  ),
  p(
    'val.bewirtschaftung',
    'Bewirtschaftung (nicht umlagefähig, Instandhaltung, Mietausfall), Anteil der Jahresmiete',
    2_500,
    'GESCHÄTZT',
  ),
  ...BAUJAHRKLASSEN.map((b) =>
    p(
      `val.alter.${b}`,
      `Vergleichsfaktor Baujahresklasse ${b}`,
      ALTER[b],
      'GESCHÄTZT',
      'bp',
      'So gewählt, dass der Mix der Baujahresklassen im Mittel den Regionspreis trifft.',
    ),
  ),
  ...ZUSTAENDE.map((z) =>
    p(
      `val.stau.${z}`,
      `Instandhaltungsstau je m² bei Zustand ${z} (Barwert)`,
      STAU[z],
      'GESCHÄTZT',
      'cent',
      'Cent je m² Wohnfläche; vereinfacht bis Bauteilzustände (02 §2.11) kommen.',
    ),
  ),
  p('val.baujahr.grenze.nachkrieg', 'Baujahresklasse NACHKRIEG ab', 1_949, 'DESIGN', 'jahr', 'Kalenderjahr.'),
  p('val.baujahr.grenze.modern', 'Baujahresklasse MODERN ab', 1_979, 'DESIGN', 'jahr', 'Kalenderjahr.'),
  p('val.baujahr.grenze.jung', 'Baujahresklasse JUNG ab', 2_000, 'DESIGN', 'jahr', 'Kalenderjahr.'),
  p(
    'val.untergrenze',
    'Untergrenze des Werts als Anteil des Vergleichswerts',
    2_000,
    'DESIGN',
    'bp',
    'Vereinfachter Bodenwertanteil: Stau und Mängel drücken den Wert nicht unter diesen Anteil.',
  ),
  p(
    'val.gutachter.sigma',
    'Streuung des Gutachterwerts um den wahren Wert (Standardabweichung)',
    300,
    'GESCHÄTZT',
    'bp',
    'Ein Gutachten liegt im Mittel richtig, im Einzelfall einige Prozent daneben (02 §2.16, δ ~ N(0, σ)).',
  ),
  p(
    'val.gutachter.genauigkeitFaktor',
    'Genauigkeit des Gutachtens als Vielfaches der Streuung (Bandbreite ± Faktor × σ)',
    2,
    'DESIGN',
    'anzahl',
    'Die ausgewiesene Genauigkeit ist σ mal Faktor; sie sagt nichts über den Fehler im Einzelfall.',
  ),
  p(
    'val.gutachter.honorar',
    'Honorar eines Verkehrswertgutachtens (Kurzgutachten)',
    60_000,
    'GESCHÄTZT',
    'cent',
    'Annahme für ein Kurzgutachten einer Eigentumswohnung; kein Beleg im Vault (LR-52).',
  ),
  p('val.gutachter.dauer', 'Dauer bis zum Gutachten', 1, 'DESIGN', 'monate'),
  p(
    'val.gutachter.gueltigkeit',
    'Gültigkeit eines Gutachtens: so lange bestellst du für dasselbe Objekt kein zweites',
    12,
    'DESIGN',
    'monate',
    'Verhindert, den Gutachterfehler durch Wiederholen wegzumitteln (Wiederholungs-Exploit, 02 §3.2).',
  ),
  p(
    'val.sicht.band.ohneWissen',
    'Bandbreite deiner Wertschätzung ohne Gutachten und ohne geprüfte Lage (± Anteil des Werts)',
    1_500,
    'DESIGN',
    'bp',
    'Je weniger du über Lage und Zustand geprüft hast, desto breiter das Band.',
  ),
  p(
    'val.sicht.band.geprueft',
    'Bandbreite deiner Wertschätzung mit geprüfter Lage (± Anteil des Werts)',
    800,
    'DESIGN',
    'bp',
  ),
]) as Record<BewertungParameterId, Parameter>;

export interface BewertungParameter {
  omegaBp: number;
  /** Gewicht des Vergleichswerts eines MFH und dessen Preisfaktor gegenüber der ETW (Z14). */
  omegaMfhBp: number;
  mfhPreisfaktorBp: number;
  liegenschaftszinsBp: Record<Lageklasse, number>;
  bewirtschaftungBp: number;
  alterBp: Record<Baujahrklasse, number>;
  stauCentJeM2: Record<(typeof ZUSTAENDE)[number], number>;
  grenzeNachkrieg: number;
  grenzeModern: number;
  grenzeJung: number;
  untergrenzeBp: number;
}

function wert(id: BewertungParameterId): number {
  return BEWERTUNG_PARAMETER[id].wert;
}

export function bewertungParameter(): BewertungParameter {
  return {
    omegaBp: wert('val.omega.ETW'),
    omegaMfhBp: wert('val.omega.MFH'),
    mfhPreisfaktorBp: wert('val.vergleich.mfhFaktor'),
    liegenschaftszinsBp: {
      A: wert('val.liegenschaftszins.A'),
      B: wert('val.liegenschaftszins.B'),
      C: wert('val.liegenschaftszins.C'),
      D: wert('val.liegenschaftszins.D'),
    },
    bewirtschaftungBp: wert('val.bewirtschaftung'),
    alterBp: {
      ALTBAU: wert('val.alter.ALTBAU'),
      NACHKRIEG: wert('val.alter.NACHKRIEG'),
      MODERN: wert('val.alter.MODERN'),
      JUNG: wert('val.alter.JUNG'),
    },
    stauCentJeM2: {
      GUT: wert('val.stau.GUT'),
      MITTEL: wert('val.stau.MITTEL'),
      SCHLECHT: wert('val.stau.SCHLECHT'),
    },
    grenzeNachkrieg: wert('val.baujahr.grenze.nachkrieg'),
    grenzeModern: wert('val.baujahr.grenze.modern'),
    grenzeJung: wert('val.baujahr.grenze.jung'),
    untergrenzeBp: wert('val.untergrenze'),
  };
}

/** Baujahresklasse nach den DESIGN-Grenzen. */
export function baujahrklasse(baujahr: number, p: BewertungParameter = bewertungParameter()): Baujahrklasse {
  if (baujahr >= p.grenzeJung) return 'JUNG';
  if (baujahr >= p.grenzeModern) return 'MODERN';
  if (baujahr >= p.grenzeNachkrieg) return 'NACHKRIEG';
  return 'ALTBAU';
}
