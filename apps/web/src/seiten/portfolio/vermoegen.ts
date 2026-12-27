import type { PortfolioZeile } from '@immo/sim-core';

/** So viele Objekte bekommen einen eigenen Balken (Darstellung, keine Fachzahl); der Rest steht zusammen in einem. */
export const BALKEN_MAX = 8;

export interface VermoegenBalken {
  /** Kennung für den Link; fehlt beim Sammelbalken. */
  objekt: string | null;
  /** Objekte in diesem Balken. */
  anzahl: number;
  /** Marktwert minus Restschuld, negativ bei Überschuldung. */
  deinCent: number;
  schuldCent: number;
}

/** Teilt jedes Objekt in deinen Anteil und die Restschuld, das wertvollste zuerst. */
export function vermoegen(zeilen: readonly PortfolioZeile[]) {
  const alle = zeilen
    .map((z) => {
      const wert = z.werte.WERT[0]?.wert ?? 0;
      const schuldCent = z.werte.FINANZIERUNG[0]?.wert ?? 0;
      return { objekt: z.objekt as string | null, anzahl: 1, deinCent: wert - schuldCent, schuldCent };
    })
    .sort((a, b) => b.deinCent + b.schuldCent - (a.deinCent + a.schuldCent));
  const summe = {
    deinCent: alle.reduce((s, b) => s + b.deinCent, 0),
    schuldCent: alle.reduce((s, b) => s + b.schuldCent, 0),
  };
  const zuViele = alle.length > BALKEN_MAX + 1;
  const balken: VermoegenBalken[] = zuViele ? alle.slice(0, BALKEN_MAX) : alle;
  if (zuViele) {
    const rest = alle.slice(BALKEN_MAX);
    balken.push({
      objekt: null,
      anzahl: rest.length,
      deinCent: rest.reduce((s, b) => s + b.deinCent, 0),
      schuldCent: rest.reduce((s, b) => s + b.schuldCent, 0),
    });
  }
  const laengster = Math.max(0, ...balken.map((b) => Math.max(b.deinCent, 0) + b.schuldCent));
  return { balken, summe, laengster };
}
