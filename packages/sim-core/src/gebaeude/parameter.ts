/**
 * Parameter des Gebäudemodells (02 §2.11, ADR 0009): Lebensdauern, Kosten, Hazard, II.-BV-Sätze, Petersche Formel,
 * Modernisierungsumlage und Solarpflicht. Lebensdauern und Kosten sind GESCHÄTZT (LR-43: der Vault verlangt BBSR-Belege,
 * die nicht vorliegen), Hazard GESCHÄTZT (LR-44), II.-BV-Sätze und Umlageregeln BELEGT.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import { BAUTEIL_TYPEN, type BauteilTyp } from './typen.ts';

const STAND = '2026-12-07';
const Q_MODELL = '02 §2.11 Gebäude; 12 §4';
const Q_ANNAHME = `${Q_MODELL}; Zahlenwert Annahme Z11`;

type Einheit = Parameter['einheit'];

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Einheit,
  status: ParameterStatus,
  quelle: string,
  luecke?: string,
  hinweis?: string,
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle,
      stand: STAND,
      ...(luecke ? { luecke } : {}),
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

const LEBENSDAUER: Record<BauteilTyp, number> = {
  DACH: 50,
  FASSADE: 40,
  FENSTER: 35,
  HEIZUNG: 20,
  LEITUNGEN: 50,
  ELEKTRIK: 40,
  BAD: 30,
  BODEN: 20,
};
/** Kosten des Austauschs in Cent je m² Wohnfläche der Wohnung (bei GE dein Anteil; Datenpunkt Dach: 3.000 EUR für 60 m²). */
const KOSTEN: Record<BauteilTyp, number> = {
  DACH: 5_000,
  FASSADE: 12_000,
  FENSTER: 15_000,
  HEIZUNG: 8_000,
  LEITUNGEN: 9_000,
  ELEKTRIK: 7_000,
  BAD: 15_000,
  BODEN: 8_000,
};
/** Ausfallwahrscheinlichkeit je Monat am Ende der Lebensdauer in Basispunkten (nur Bauteile mit Ausfallfolge). */
const H0: Record<'HEIZUNG' | 'DACH' | 'LEITUNGEN', number> = { HEIZUNG: 80, DACH: 25, LEITUNGEN: 60 };

const lebensdauer = Object.fromEntries(
  BAUTEIL_TYPEN.map((t) =>
    p(
      `building.lebensdauer.${t}`,
      `Nominale Lebensdauer ${t}`,
      LEBENSDAUER[t],
      'jahre',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-43',
      'BBSR-Tabelle liegt nicht vor; der Vault verlangt Beleg statt Schätzung.',
    ),
  ),
) as Record<`building.lebensdauer.${BauteilTyp}`, Parameter>;

const kosten = Object.fromEntries(
  BAUTEIL_TYPEN.map((t) =>
    p(
      `building.kosten.${t}`,
      `Austauschkosten ${t} je m² Wohnfläche (dein Anteil)`,
      KOSTEN[t],
      'cent',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-43',
      'Datenpunkte in 12 §4.3 sind nur historisch; Kosten 2026 ungeprüft.',
    ),
  ),
) as Record<`building.kosten.${BauteilTyp}`, Parameter>;

const hazardH0 = Object.fromEntries(
  (Object.keys(H0) as (keyof typeof H0)[]).map((t) =>
    p(
      `building.hazard.h0.${t}`,
      `Ausfallrate ${t} je Monat am Ende der Lebensdauer`,
      H0[t],
      'bp',
      'GESCHÄTZT',
      `${Q_MODELL}; Hazard h₀ × (Alter/Lebensdauer)^k`,
      'LR-44',
      'Keine belastbare Häufigkeit im Vault (12 §4.1: L-20).',
    ),
  ),
) as Record<`building.hazard.h0.${keyof typeof H0}`, Parameter>;

const EINZEL = Object.fromEntries([
  p(
    'building.hazard.k',
    'Hazard-Exponent k (Weibull-artig, 2 bis 4)',
    3,
    'anteil',
    'GESCHÄTZT',
    Q_MODELL,
    'LR-44',
  ),
  p(
    'building.hazard.max',
    'Obergrenze der Ausfallrate je Monat',
    1_500,
    'bp',
    'DESIGN',
    `${Q_MODELL}; Spielmechanik Z11`,
  ),
  p(
    'building.hazard.notreparatur.verkuerzung',
    'Verkürzung der Restlebensdauer je Notreparatur',
    1_500,
    'bp',
    'DESIGN',
    `${Q_MODELL}; Spielmechanik Z11`,
  ),
  p(
    'building.hazard.notreparatur.minRest',
    'Untergrenze der Lebensdauer nach Notreparaturen',
    3_000,
    'bp',
    'DESIGN',
    `${Q_MODELL}; Spielmechanik Z11`,
  ),
  p(
    'building.notreparatur.anteil',
    'Kosten einer Notreparatur als Anteil der Austauschkosten',
    1_500,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.minderung.HEIZUNG',
    'Mietminderung bei Heizungsausfall (Anteil der Kaltmiete)',
    2_000,
    'bp',
    'GESCHÄTZT',
    `${Q_MODELL}; 12 §6 E-09`,
    'LR-43',
    'Minderung nach Einzelfall; Wert Annahme.',
  ),
  p(
    'building.start.ersatz.GUT',
    'Chance, dass ein überfälliges Bauteil bei gutem Zustand schon erneuert wurde',
    9_000,
    'bp',
    'DESIGN',
    `${Q_MODELL}; Startzustand`,
    'LR-44',
  ),
  p(
    'building.start.ersatz.MITTEL',
    'Chance bei mittlerem Zustand',
    5_000,
    'bp',
    'DESIGN',
    `${Q_MODELL}; Startzustand`,
    'LR-44',
  ),
  p(
    'building.start.ersatz.SCHLECHT',
    'Chance bei schlechtem Zustand',
    1_000,
    'bp',
    'DESIGN',
    `${Q_MODELL}; Startzustand`,
    'LR-44',
  ),
  p(
    'building.start.streuung',
    'Streuung des Einbaujahrs bei Erneuerung (± Jahre)',
    4,
    'jahre',
    'DESIGN',
    `${Q_MODELL}; Startzustand`,
  ),
  p(
    'building.heizung.oelBisBaujahr',
    'Gebäude bis zu diesem Baujahr haben meist Öl',
    1_975,
    'jahr',
    'GESCHÄTZT',
    `${Q_MODELL}; Verteilung der Heizungsträger nach Baujahr, Zahlenwert Annahme Z11`,
    'LR-43',
  ),
  p(
    'building.heizung.gasBisBaujahr',
    'Gebäude bis zu diesem Baujahr haben meist Gas',
    2_005,
    'jahr',
    'GESCHÄTZT',
    `${Q_MODELL}; Verteilung der Heizungsträger nach Baujahr, Zahlenwert Annahme Z11`,
    'LR-43',
  ),
  p(
    'building.heizung.fernwaermeAnteil',
    'Anteil der Gebäude mit Fernwärme',
    1_500,
    'bp',
    'GESCHÄTZT',
    `${Q_MODELL}; Verteilung der Heizungsträger nach Baujahr, Zahlenwert Annahme Z11`,
    'LR-43',
  ),
  p(
    'building.plan.restnutzungMin',
    'Mindest-Restnutzungsdauer im Bauteilplan',
    2,
    'jahre',
    'DESIGN',
    `${Q_MODELL}; verhindert Ausreißer`,
  ),
  p(
    'building.plan.horizont',
    'Planungszeitraum der Rücklagendeckung',
    10,
    'jahre',
    'DESIGN',
    `${Q_MODELL}; 12 §4.2`,
  ),
  p(
    'building.iibv.unter22',
    'II.-BV-Satz Bezugsfertigkeit unter 22 Jahre (je m² und Jahr)',
    1_150,
    'cent',
    'BELEGT',
    '12 §4.2; IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
    undefined,
    'Nur Orientierung, rechtlich nur für preisgebundenen Wohnraum.',
  ),
  p(
    'building.iibv.ab22',
    'II.-BV-Satz ab 22 Jahren',
    1_458,
    'cent',
    'BELEGT',
    '12 §4.2; IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
  ),
  p(
    'building.iibv.ab32',
    'II.-BV-Satz ab 32 Jahren',
    1_862,
    'cent',
    'BELEGT',
    '12 §4.2; IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
  ),
  p(
    'building.iibv.grenze1',
    'Alter ab dem der mittlere II.-BV-Satz gilt',
    22,
    'jahre',
    'BELEGT',
    '12 §4.2; IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
  ),
  p(
    'building.iibv.grenze2',
    'Alter ab dem der höchste II.-BV-Satz gilt',
    32,
    'jahre',
    'BELEGT',
    '12 §4.2; IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
  ),
  p(
    'building.petersche.herstellung',
    'Herstellungskosten je m² für die Petersche Formel',
    250_000,
    'cent',
    'GESCHÄTZT',
    `${Q_MODELL}; 12 §4.2`,
    'LR-43',
  ),
  p(
    'building.petersche.faktor',
    'Faktor der Petersche Formel (× 1,5)',
    150,
    'faktor_x100',
    'BELEGT',
    '12 §4.2 Faustregel (P-60); IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
    undefined,
    'Faustregel, kein Gesetz.',
  ),
  p(
    'building.petersche.jahre',
    'Zeitraum der Petersche Formel (/ 80 Jahre)',
    80,
    'jahre',
    'BELEGT',
    '12 §4.2 Faustregel (P-60); IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30)',
  ),
  p(
    'building.petersche.geAnteil',
    'Anteil Gemeinschaftseigentum an der Petersche Formel bei WEG',
    6_750,
    'bp',
    'ABGELEITET',
    '12 §4.2 Faustregel; IC-Vault [[Instandhaltungsplanung]] (Stand 2026-09-30): oft 65 bis 70 %, hier die Mitte',
  ),
]) as Record<string, Parameter>;

export const GEBAEUDE_PARAMETER = {
  ...lebensdauer,
  ...kosten,
  ...hazardH0,
  ...EINZEL,
} as Record<GebaeudeParameterId, Parameter>;

export type GebaeudeParameterId =
  | `building.lebensdauer.${BauteilTyp}`
  | `building.kosten.${BauteilTyp}`
  | `building.hazard.h0.${'HEIZUNG' | 'DACH' | 'LEITUNGEN'}`
  | 'building.hazard.k'
  | 'building.hazard.max'
  | 'building.hazard.notreparatur.verkuerzung'
  | 'building.hazard.notreparatur.minRest'
  | 'building.notreparatur.anteil'
  | 'building.minderung.HEIZUNG'
  | 'building.start.ersatz.GUT'
  | 'building.start.ersatz.MITTEL'
  | 'building.start.ersatz.SCHLECHT'
  | 'building.start.streuung'
  | 'building.heizung.oelBisBaujahr'
  | 'building.heizung.gasBisBaujahr'
  | 'building.heizung.fernwaermeAnteil'
  | 'building.plan.restnutzungMin'
  | 'building.plan.horizont'
  | 'building.iibv.unter22'
  | 'building.iibv.ab22'
  | 'building.iibv.ab32'
  | 'building.iibv.grenze1'
  | 'building.iibv.grenze2'
  | 'building.petersche.herstellung'
  | 'building.petersche.faktor'
  | 'building.petersche.jahre'
  | 'building.petersche.geAnteil';
