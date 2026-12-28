/**
 * Durchschnittliche Nettokaltmiete im Bestand je Kreis (Zensus 2022, Stichtag 15.05.2022), aus dem 1-km-Gitter der
 * amtlichen Statistik je Kreis gemittelt (`tools/zensus-miete.py`). Bestand heißt: laufende Mietverträge, auch alte.
 * Angebotsmieten liegen darüber, der Abstand steht als Schätzung in der Parameter-Registry (`welt.struktur.miete.*`).
 */
import roh from '../../zensus/bestandsmieten-2022.json' with { type: 'json' };

export interface Bestandsmiete {
  /** Kreis (5 Stellen), Land (2 Stellen) oder '00' für Deutschland. */
  ars: string;
  /** Cent je m² und Monat, netto kalt. */
  centJeM2: number;
  /** Zahl der Mietwohnungen hinter dem Mittel. */
  wohnungen: number;
}

export const BESTANDSMIETE_QUELLE = roh.quelleId;
export const BESTANDSMIETE_STICHTAG = roh.stichtag;

type Zeile = readonly [ars: string, centJeM2: number, wohnungen: number];

function ausZeile([ars, centJeM2, wohnungen]: Zeile): Bestandsmiete {
  return { ars, centJeM2, wohnungen };
}

export const bestandsmieteBund: Bestandsmiete = ausZeile(roh.bund as unknown as Zeile);

const JE_KREIS: ReadonlyMap<string, Bestandsmiete> = new Map(
  (roh.zeilen as unknown as Zeile[]).map((z) => [z[0], ausZeile(z)]),
);

/** Mittel der Kreise eines Landes, gewichtet mit ihren Mietwohnungen. */
const JE_LAND: ReadonlyMap<string, Bestandsmiete> = (() => {
  const summen = new Map<string, { cent: number; wohnungen: number }>();
  for (const b of JE_KREIS.values()) {
    const land = b.ars.slice(0, 2);
    const s = summen.get(land) ?? { cent: 0, wohnungen: 0 };
    summen.set(land, {
      cent: s.cent + b.centJeM2 * b.wohnungen,
      wohnungen: s.wohnungen + b.wohnungen,
    });
  }
  return new Map(
    [...summen].map(([ars, s]) => [
      ars,
      { ars, centJeM2: Math.round(s.cent / s.wohnungen), wohnungen: s.wohnungen },
    ]),
  );
})();

/** Bestandsmiete des Kreises, in dem die ARS liegt (5 oder mehr Stellen), oder des Landes (2 Stellen). */
export function bestandsmieteFuer(ars: string): Bestandsmiete | undefined {
  return ars.length === 2 ? JE_LAND.get(ars) : JE_KREIS.get(ars.slice(0, 5));
}

export const bestandsmieten: readonly Bestandsmiete[] = [...JE_KREIS.values()];
