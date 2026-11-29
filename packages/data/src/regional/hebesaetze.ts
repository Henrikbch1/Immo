/**
 * Bandbreiten der Grundsteuer-B-Hebesaetze je Land (docs/research/24, Empfehlung Zeile 45): nur als Bandbreite
 * und GESCHAETZT, bis Satzungen geprueft sind (LR-58). Hebesatz in Basispunkten, 375 Prozent sind 37500 bp.
 * Der Wert ist die Mitte der Bandbreite, die Grenzen stehen in der Spanne. Gewerbesteuer-Hebesaetze fehlen (LR-65).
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
