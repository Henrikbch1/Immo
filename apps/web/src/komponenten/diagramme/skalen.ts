/**
 * Skalen und Geometrie für die eigenen SVG-Diagramme (ADR 0012, ADR 0013: d3-scale, d3-array). Reine Funktionen,
 * damit sie ohne Browser testbar sind. Geld bleibt in Cent, Gerundet wird erst bei der Pixelposition.
 */
import { formatZahl } from '@immo/ui';
import { extent } from 'd3-array';
import { scaleBand, scaleLinear } from 'd3-scale';

export interface WasserfallEingabe {
  schluessel: string;
  /** Anzeigetext der Zeile. */
  label: string;
  /** Summenzeile (Anfang, Ende) oder Veränderung. */
  art: 'summe' | 'delta';
  /** Bei `summe` der Stand, bei `delta` die Veränderung, in Cent. */
  wertCent: number;
}

export interface WasserfallBalken extends WasserfallEingabe {
  /** Anfang und Ende des Balkens auf der Wertachse (Cent), `von` ≤ `bis` nicht garantiert (Abfluss: von > bis). */
  von: number;
  bis: number;
  /** Laufender Stand nach dieser Zeile. */
  stand: number;
}

/** Rechnet die Zeilen in Balken um: Summen stehen auf der Null-Linie, Veränderungen hängen am laufenden Stand. */
export function wasserfallBalken(zeilen: readonly WasserfallEingabe[]): WasserfallBalken[] {
  let stand = 0;
  return zeilen.map((z) => {
    if (z.art === 'summe') {
      stand = z.wertCent;
      return { ...z, von: 0, bis: z.wertCent, stand };
    }
    const von = stand;
    stand += z.wertCent;
    return { ...z, von, bis: stand, stand };
  });
}

export interface WasserfallSkalen {
  x: (cent: number) => number;
  zeile: (schluessel: string) => number;
  hoeheZeile: number;
  /** Wertachse: wenige Ticks, Null immer enthalten, falls im Bereich. */
  ticks: number[];
  domain: [number, number];
}

/** Skalen für ein waagerechtes Wasserfalldiagramm in einer Zeichenfläche `breite × hoehe` (Innenmaße, ohne Ränder). */
export function wasserfallSkalen(
  balken: readonly WasserfallBalken[],
  breite: number,
  hoehe: number,
): WasserfallSkalen {
  const werte = balken.flatMap((b) => [b.von, b.bis, 0]);
  const [min, max] = extent(werte) as [number, number];
  const spanne = max - min || 1;
  const polster = spanne * 0.04;
  const x = scaleLinear()
    .domain([min - (min < 0 ? polster : 0), max + polster])
    .range([0, breite])
    .nice(4);
  const band = scaleBand<string>()
    .domain(balken.map((b) => b.schluessel))
    .range([0, hoehe])
    .paddingInner(0.28);
  return {
    x: (c) => x(c),
    zeile: (k) => band(k) ?? 0,
    hoeheZeile: band.bandwidth(),
    ticks: x.ticks(4),
    domain: x.domain() as [number, number],
  };
}

/** Kurzform für Achsenwerte: 128.000 € → „128 T€“, 1,2 Mio. €. Betrag in Cent. */
export function kurzEuro(cent: number): string {
  const euro = Math.abs(cent) / 100;
  const vz = cent < 0 ? '−' : '';
  if (euro >= 1_000_000) return `${vz}${formatZahl(euro / 1_000_000, 1)}\u00a0Mio.\u00a0€`;
  if (euro >= 10_000) return `${vz}${formatZahl(Math.round(euro / 1_000))}\u00a0T€`;
  return `${vz}${formatZahl(Math.round(euro))}\u00a0€`;
}
