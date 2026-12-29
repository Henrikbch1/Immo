/**
 * Marktmiete eines Objekts aus dem heutigen Mietniveau der Region (02 §2.3): Niveau × Fläche × Mikrolage (anteilig) × Zustand. Das
 * Angebot hält sie beim Einstellen fest. Für Objekte im Bestand gilt sie Monat für Monat neu, sonst bliebe ihr Wert auf den Mieten
 * vom Kauf stehen, während neue Angebote mit dem Markt steigen.
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { RegionZustand } from '../region/typen.ts';
import type { RegionStatisch } from '../welt/typen.ts';
import { type AngebotParameter, angebotParameter } from './parameter.ts';
import type { AngebotWahrheit, Zustand } from './typen.ts';

const EINS = 10_000;
const M2X100 = 100;

export function marktmieteFuer(
  statisch: Pick<RegionStatisch, 'mieteCentJeM2'>,
  region: Pick<RegionZustand, 'mietIdx'>,
  objekt: { flaecheM2x100: number; mikrolageBp: number; zustand: Zustand },
  p: AngebotParameter = angebotParameter(),
): Cents {
  const mieteJeM2 = (statisch.mieteCentJeM2.wert * region.mietIdx) / EINS;
  // Mikrolage wirkt auf die Miete nur anteilig (gute Lage: niedrigere Rendite).
  const mikroMieteBp = EINS + ((objekt.mikrolageBp - EINS) * p.mikroMieteBp) / EINS;
  return cents(
    roundHalfAwayFromZero(
      (mieteJeM2 * (objekt.flaecheM2x100 / M2X100) * mikroMieteBp * p.zustandMieteBp[objekt.zustand]) /
        (EINS * EINS),
    ),
  );
}

/** Dieselbe Wahrheit mit der Marktmiete von heute, bei einem Haus je Wohnung. Nur für Objekte im Bestand. */
export function mitHeutigerMarktmiete(
  statisch: Pick<RegionStatisch, 'mieteCentJeM2'>,
  region: Pick<RegionZustand, 'mietIdx'>,
  wahr: AngebotWahrheit,
): AngebotWahrheit {
  const { mikrolageBp, zustand } = wahr;
  const p = angebotParameter();
  if (!wahr.einheiten) {
    const { flaecheM2x100 } = wahr;
    return {
      ...wahr,
      marktmieteCent: marktmieteFuer(statisch, region, { flaecheM2x100, mikrolageBp, zustand }, p),
    };
  }
  const einheiten = wahr.einheiten.map((e) => ({
    ...e,
    marktmieteCent: marktmieteFuer(
      statisch,
      region,
      { flaecheM2x100: e.flaecheM2x100, mikrolageBp, zustand },
      p,
    ),
  }));
  return { ...wahr, einheiten, marktmieteCent: cents(einheiten.reduce((n, e) => n + e.marktmieteCent, 0)) };
}
