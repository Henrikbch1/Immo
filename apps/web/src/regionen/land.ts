/** Landesbezogene Werte für das Regionen-Profil (Z4): Kürzel, Grunderwerbsteuer, Hebesatz-Spanne. */
import { type Parameter as DatenParameter, hebesatzBandbreite, type StatusFlag } from '@immo/data';
import { type Bundesland, GREST_PARAMETER, type Parameter, type ParameterStatus } from '@immo/sim-core';

/** Land-ARS (zwei Stellen) → Kürzel der Parameter-Registry. */
export const LAND_KUERZEL: Readonly<Record<string, Bundesland>> = {
  '01': 'SH',
  '02': 'HH',
  '03': 'NI',
  '04': 'HB',
  '05': 'NW',
  '06': 'HE',
  '07': 'RP',
  '08': 'BW',
  '09': 'BY',
  '10': 'SL',
  '11': 'BE',
  '12': 'BB',
  '13': 'MV',
  '14': 'SN',
  '15': 'ST',
  '16': 'TH',
};

/** Länder, für die Landesverordnungen zum Mietrecht und Hebesatz-Spannen erfasst sind. */
export const ERFASSTE_LAENDER = ['03', '04', '05'] as const;
type ErfasstesLand = (typeof ERFASSTE_LAENDER)[number];

export function istErfasstesLand(landArs: string): landArs is ErfasstesLand {
  return (ERFASSTE_LAENDER as readonly string[]).includes(landArs);
}

/** Landesregeln für die ARS eines Gebiets erfasst (Niedersachsen, Bremen, Nordrhein-Westfalen)? */
export function landErfasst(ars: string): boolean {
  return istErfasstesLand(ars.slice(0, 2));
}

/** Status aus @immo/data (ASCII) in die Schreibweise von sim-core und Oberfläche. */
export function statusAusDaten(s: StatusFlag): ParameterStatus {
  return s === 'GESCHAETZT' ? 'GESCHÄTZT' : s;
}

/** Grunderwerbsteuer-Parameter des Landes, in dem die ARS liegt. */
export function grunderwerbsteuer(ars: string): Parameter | undefined {
  const kuerzel = LAND_KUERZEL[ars.slice(0, 2)];
  return kuerzel ? GREST_PARAMETER[`knk.grest.${kuerzel}`] : undefined;
}

/** Bandbreite Hebesatz Grundsteuer B, nur für erfasste Länder. */
export function hebesatzSpanne(ars: string): DatenParameter | undefined {
  const land = ars.slice(0, 2);
  return istErfasstesLand(land) ? hebesatzBandbreite(land) : undefined;
}

/** Heutiges Datum im Browser als ISO-Datum JJJJ-MM-TT (Stichtag der Regeln). */
export function heuteIso(jetzt: Date = new Date()): string {
  const m = String(jetzt.getMonth() + 1).padStart(2, '0');
  const t = String(jetzt.getDate()).padStart(2, '0');
  return `${jetzt.getFullYear()}-${m}-${t}`;
}
