/**
 * Bandbreiten der Grundsteuer-B-Hebesaetze je Land (docs/research/24, Empfehlung Zeile 45): nur als Bandbreite
 * und GESCHAETZT, bis Satzungen geprueft sind (LR-58). Hebesatz in Basispunkten, 375 Prozent sind 37500 bp.
 * Der Wert ist die Mitte der Bandbreite, die Grenzen stehen in der Spanne. Gewerbesteuer der Gemeinden fehlt (LR-65),
 * Landesdurchschnitte der Realsteuern stehen in realsteuerLand (Destatis).
 */
import { Parameter } from '../schema.ts';

const STAND = '2026-11-27';
const QUELLE = 'research-24-hebesaetze';

function bandbreite(land: string, kurz: string, minBp: number, maxBp: number): Parameter {
  return Parameter.parse({
    id: `grundsteuer-b-hebesatz-bandbreite-${kurz}`,
    wert: (minBp + maxBp) / 2,
    einheit: 'bp',
    status: 'GESCHAETZT',
    sicherheit: 'C',
    quellen: [QUELLE],
    stand: STAND,
    regional: 'LAND',
    spanne: { min: minBp, max: maxBp },
    herleitung: `Bandbreite der unverifizierten Hebesätze Grundsteuer B großer Städte in ${land}, Wert ist die Mitte`,
    luecke: 'LR-58',
    vaultZiel: `steuern/grundsteuer-hebesaetze-${kurz}`,
    herkunft: 'SPIEL',
  });
}

export const hebesatzBandbreiten: readonly Parameter[] = [
  bandbreite('Nordrhein-Westfalen', 'nrw', 37500, 70000),
  bandbreite('Niedersachsen', 'nds', 70000, 90000),
  bandbreite('Bremen', 'hb', 70000, 90000),
];

const NACH_LAND_ARS: Readonly<Record<string, string>> = {
  '03': 'nds',
  '04': 'hb',
  '05': 'nrw',
};

/** Bandbreite des Hebesatzes Grundsteuer B für ein Land (ARS 03, 04 oder 05), sonst undefined. */
export function hebesatzBandbreite(landArs: string): Parameter | undefined {
  const kurz = NACH_LAND_ARS[landArs];
  if (kurz === undefined) return undefined;
  return hebesatzBandbreiten.find((p) => p.id.endsWith(`-${kurz}`));
}

const STAND_REALSTEUER = '2026-11-29';
const GRUNDSTEUER_B_JAHR = 2021;
const GEWERBESTEUER_JAHR = 2025;

interface RealsteuerZeile {
  land: string;
  kurz: string;
  grundsteuerB2021Bp: number;
  gewerbesteuer2025Bp: number;
}

/**
 * Gewogene Durchschnittshebesaetze je Land (Destatis, Sicherheit A). Grundsteuer B aus dem Realsteuervergleich 2021
 * (Tabelle 6.1), Gewerbesteuer aus dem Realsteuervergleich 2025 (Tabelle 71231-b01, auf ganze bp gerundet).
 * Hebesatz in Basispunkten: 403 Prozent sind 40300 bp.
 */
const REALSTEUER_ZEILEN: Readonly<Record<string, RealsteuerZeile>> = {
  '01': { land: 'Schleswig-Holstein', kurz: 'sh', grundsteuerB2021Bp: 40800, gewerbesteuer2025Bp: 39112 },
  '02': { land: 'Hamburg', kurz: 'hh', grundsteuerB2021Bp: 54000, gewerbesteuer2025Bp: 47000 },
  '03': { land: 'Niedersachsen', kurz: 'nds', grundsteuerB2021Bp: 44300, gewerbesteuer2025Bp: 41491 },
  '04': { land: 'Bremen', kurz: 'hb', grundsteuerB2021Bp: 68700, gewerbesteuer2025Bp: 46000 },
  '05': { land: 'Nordrhein-Westfalen', kurz: 'nrw', grundsteuerB2021Bp: 57900, gewerbesteuer2025Bp: 45857 },
  '06': { land: 'Hessen', kurz: 'he', grundsteuerB2021Bp: 50300, gewerbesteuer2025Bp: 42170 },
  '07': { land: 'Rheinland-Pfalz', kurz: 'rp', grundsteuerB2021Bp: 41200, gewerbesteuer2025Bp: 40041 },
  '08': { land: 'Baden-Württemberg', kurz: 'bw', grundsteuerB2021Bp: 40400, gewerbesteuer2025Bp: 37648 },
  '09': { land: 'Bayern', kurz: 'by', grundsteuerB2021Bp: 39600, gewerbesteuer2025Bp: 37690 },
  '10': { land: 'Saarland', kurz: 'sl', grundsteuerB2021Bp: 46900, gewerbesteuer2025Bp: 44755 },
  '11': { land: 'Berlin', kurz: 'be', grundsteuerB2021Bp: 81000, gewerbesteuer2025Bp: 41000 },
  '12': { land: 'Brandenburg', kurz: 'bb', grundsteuerB2021Bp: 41200, gewerbesteuer2025Bp: 34135 },
  '13': { land: 'Mecklenburg-Vorpommern', kurz: 'mv', grundsteuerB2021Bp: 43400, gewerbesteuer2025Bp: 40297 },
  '14': { land: 'Sachsen', kurz: 'sn', grundsteuerB2021Bp: 50000, gewerbesteuer2025Bp: 41604 },
  '15': { land: 'Sachsen-Anhalt', kurz: 'st', grundsteuerB2021Bp: 42400, gewerbesteuer2025Bp: 39101 },
  '16': { land: 'Thüringen', kurz: 'th', grundsteuerB2021Bp: 43800, gewerbesteuer2025Bp: 41483 },
};

export interface RealsteuerLand {
  /** Grundsteuer B 2021, vor der Grundsteuerreform, daher GESCHAETZT. */
  grundsteuerB: Parameter;
  /** Gewerbesteuer 2025, BELEGT. */
  gewerbesteuer: Parameter;
}

function realsteuerParameter(z: RealsteuerZeile): RealsteuerLand {
  return {
    grundsteuerB: Parameter.parse({
      id: `grundsteuer-b-hebesatz-durchschnitt-${GRUNDSTEUER_B_JAHR}-${z.kurz}`,
      wert: z.grundsteuerB2021Bp,
      einheit: 'bp',
      status: 'GESCHAETZT',
      sicherheit: 'A',
      quellen: ['destatis-realsteuervergleich-2021'],
      stand: STAND_REALSTEUER,
      regional: 'LAND',
      spanne: { min: z.grundsteuerB2021Bp, max: z.grundsteuerB2021Bp },
      herleitung: `Gewogener Durchschnittshebesatz Grundsteuer B ${GRUNDSTEUER_B_JAHR} in ${z.land}, Gemeinden insgesamt. Wert vor der Grundsteuerreform 2025, heute nicht mehr vergleichbar.`,
      luecke: 'LR-58',
      vaultZiel: `steuern/grundsteuer-hebesaetze-${z.kurz}`,
      herkunft: 'SPIEL',
    }),
    gewerbesteuer: Parameter.parse({
      id: `gewerbesteuer-hebesatz-durchschnitt-${GEWERBESTEUER_JAHR}-${z.kurz}`,
      wert: z.gewerbesteuer2025Bp,
      einheit: 'bp',
      // Amtlicher Wert (Destatis), aber noch nicht im IC-Vault: daher GESCHAETZT bis zur Übernahme (CLAUDE.md).
      status: 'GESCHAETZT',
      sicherheit: 'A',
      quellen: ['destatis-realsteuervergleich-2025'],
      stand: STAND_REALSTEUER,
      regional: 'LAND',
      spanne: { min: z.gewerbesteuer2025Bp, max: z.gewerbesteuer2025Bp },
      herleitung: `Gewogener Durchschnittshebesatz Gewerbesteuer ${GEWERBESTEUER_JAHR} in ${z.land}, auf ganze Basispunkte gerundet. Amtlicher Wert, noch nicht im Vault geprüft.`,
      luecke: 'LR-65',
      vaultZiel: `steuern/gewerbesteuer-hebesaetze-${z.kurz}`,
      herkunft: 'SPIEL',
    }),
  };
}

const REALSTEUER_JE_LAND: Readonly<Record<string, RealsteuerLand>> = Object.fromEntries(
  Object.entries(REALSTEUER_ZEILEN).map(([ars, z]) => [ars, realsteuerParameter(z)]),
);

/** Landesdurchschnitte Grundsteuer B (2021) und Gewerbesteuer (2025) für ein Land (ARS 01 bis 16), sonst undefined. */
export function realsteuerLand(landArs: string): RealsteuerLand | undefined {
  return REALSTEUER_JE_LAND[landArs];
}
