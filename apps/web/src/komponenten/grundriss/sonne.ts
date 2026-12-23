/**
 * Sonnenstand und Lichtflecken im Grundriss. Gerechnet für die Tagundnachtgleiche auf 52° Nord in Sonnenzeit, ohne Nachbarhäuser:
 * Das zeigt, wie sich Himmelsrichtungen unterscheiden, nicht den Verlauf an einem bestimmten Tag.
 */
import type { Fenster, Grundriss, Raum, Richtung } from '@immo/sim-core';

const GRAD = Math.PI / 180;
const BREITE = 52 * GRAD;

export type Tageszeit = 'MORGENS' | 'MITTAGS' | 'NACHMITTAGS';
export const STUNDE: Readonly<Record<Tageszeit, number>> = { MORGENS: 8, MITTAGS: 12, NACHMITTAGS: 16 };

export interface Sonnenstand {
  /** Azimut im Uhrzeigersinn von Norden, in Grad. */
  azimut: number;
  hoehe: number;
}

export function sonnenstand(stunde: number): Sonnenstand {
  const h = (stunde - 12) * 15 * GRAD;
  const hoehe = Math.asin(Math.cos(BREITE) * Math.cos(h));
  const vonSued = Math.atan2(Math.sin(h), Math.sin(BREITE) * Math.cos(h));
  return { azimut: 180 + vonSued / GRAD, hoehe: hoehe / GRAD };
}

/** Himmelsrichtung (Grad) als Vektor auf dem Blatt; die Straßenseite liegt unten. */
export function aufBlatt(azimut: number, strasse: Richtung): [number, number] {
  const d = (azimut - strasse * 45) * GRAD;
  return [-Math.sin(d), Math.cos(d)];
}

const NORMALE = { STRASSE: [0, 1], HOF: [0, -1], LINKS: [-1, 0], RECHTS: [1, 0] } as const;
/** Brüstung und Sturz über dem Fußboden in cm. */
const HOEHEN = { FENSTER: [85, 230], BALKONTUER: [8, 225] } as const;

export interface Lichtfleck {
  raum: string;
  punkte: [number, number][];
}

/** Lichtfleck je Fenster: das Fenster, entlang der Sonnenstrahlen auf den Boden geworfen. */
export function lichtflecken(g: Pick<Grundriss, 'fenster' | 'strasse'>, s: Sonnenstand): Lichtfleck[] {
  if (s.hoehe <= 0) return [];
  const [sx, sy] = aufBlatt(s.azimut, g.strasse);
  const jeHoehe = 1 / Math.tan(s.hoehe * GRAD);
  return g.fenster.flatMap((f): Lichtfleck[] => {
    const [nx, ny] = NORMALE[f.seite];
    // Streiflicht kommt durch die Laibung kaum herein.
    if (sx * nx + sy * ny < 0.12) return [];
    const [unten, oben] = HOEHEN[f.art];
    const [a, b] = innenkante(f);
    const wirf = ([x, y]: [number, number], h: number): [number, number] => [
      x - sx * h * jeHoehe,
      y - sy * h * jeHoehe,
    ];
    return [{ raum: f.raum, punkte: [wirf(a, unten), wirf(b, unten), wirf(b, oben), wirf(a, oben)] }];
  });
}

function innenkante(f: Fenster): [[number, number], [number, number]] {
  switch (f.seite) {
    case 'STRASSE':
      return [
        [f.x, f.y],
        [f.x + f.b, f.y],
      ];
    case 'HOF':
      return [
        [f.x, f.y + f.t],
        [f.x + f.b, f.y + f.t],
      ];
    case 'LINKS':
      return [
        [f.x + f.b, f.y],
        [f.x + f.b, f.y + f.t],
      ];
    case 'RECHTS':
      return [
        [f.x, f.y],
        [f.x, f.y + f.t],
      ];
  }
}

export function raumTeile(r: Raum) {
  return r.dazu ? [r, ...r.dazu] : [r];
}
