/** Landesbezogene Werte für das Regionen-Profil (Z4): Kürzel, Grunderwerbsteuer, Hebesatz-Spanne, Landesdurchschnitte. */
import {
  type Parameter as DatenParameter,
  hebesatzBandbreite,
  realsteuerLand,
  type StatusFlag,
} from '@immo/data';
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

/** Status aus @immo/data (ASCII) in die Schreibweise von sim-core und Oberfläche. */
export function statusAusDaten(s: StatusFlag): ParameterStatus {
  return s === 'GESCHAETZT' ? 'GESCHÄTZT' : s;
}

/** Grunderwerbsteuer-Parameter des Landes, in dem die ARS liegt. */
export function grunderwerbsteuer(ars: string): Parameter | undefined {
  const kuerzel = LAND_KUERZEL[ars.slice(0, 2)];
  return kuerzel ? GREST_PARAMETER[`knk.grest.${kuerzel}`] : undefined;
}

/** Bandbreite Hebesatz Grundsteuer B großer Städte, nur für Niedersachsen, Bremen und Nordrhein-Westfalen. */
export function hebesatzSpanne(ars: string): DatenParameter | undefined {
  return hebesatzBandbreite(ars.slice(0, 2));
}

/** Landesdurchschnitte der Realsteuern (Grundsteuer B 2021, Gewerbesteuer) für das Land der ARS. */
export function realsteuerDesLandes(ars: string): ReturnType<typeof realsteuerLand> {
  return realsteuerLand(ars.slice(0, 2));
}

/** Heutiges Datum im Browser als ISO-Datum JJJJ-MM-TT (Stichtag der Regeln). */
export function heuteIso(jetzt: Date = new Date()): string {
  const m = String(jetzt.getMonth() + 1).padStart(2, '0');
  const t = String(jetzt.getDate()).padStart(2, '0');
  return `${jetzt.getFullYear()}-${m}-${t}`;
}
