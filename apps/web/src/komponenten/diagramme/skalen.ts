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
  // Etwa alle 110 Pixel eine Marke, damit sich die Beschriftungen auf schmalen Bildschirmen nicht überlagern.
  const marken = Math.max(2, Math.min(4, Math.floor(breite / 110)));
  const x = scaleLinear()
    .domain([min - (min < 0 ? polster : 0), max + polster])
    .range([0, breite])
    .nice(marken);
  const band = scaleBand<string>()
    .domain(balken.map((b) => b.schluessel))
    .range([0, hoehe])
    .paddingInner(0.28);
  return {
    x: (c) => x(c),
    zeile: (k) => band(k) ?? 0,
    hoeheZeile: band.bandwidth(),
    ticks: x.ticks(marken),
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

/** Geschätzte Breite eines Zeichens der Achsenbeschriftung (Fira Sans, 13 px), eher großzügig. */
export const ZEICHEN_PX = 7.2;

/**
 * Bricht eine Achsenbeschriftung an Leerzeichen in Zeilen zu höchstens `maxZeichen` Zeichen um. Ein einzelnes Wort,
 * das länger ist, bleibt ganz (der Rand wächst dann mit, siehe `wasserfallRandLinks`).
 */
export function umbrechen(label: string, maxZeichen: number): string[] {
  const zeilen: string[] = [];
  let aktuell = '';
  for (const wort of label.split(' ')) {
    if (aktuell && aktuell.length + 1 + wort.length > maxZeichen) {
      zeilen.push(aktuell);
      aktuell = wort;
    } else {
      aktuell = aktuell ? `${aktuell} ${wort}` : wort;
    }
  }
  if (aktuell) zeilen.push(aktuell);
  return zeilen;
}

/**
 * Linker Rand für die Zeilenbeschriftungen: so breit wie die längste umbrochene Zeile, höchstens 40 % der Breite.
 * Liefert auch die umbrochenen Zeilen je Beschriftung, damit nichts links abgeschnitten wird.
 */
export function wasserfallRandLinks(
  labels: readonly string[],
  breite: number,
): { links: number; zeilen: string[][] } {
  const abstand = 14;
  const maxPx = Math.max(72, Math.round(breite * 0.4));
  const maxZeichen = Math.max(6, Math.floor((maxPx - abstand) / ZEICHEN_PX));
  const zeilen = labels.map((l) => umbrechen(l, maxZeichen));
  const laengste = Math.max(0, ...zeilen.flat().map((z) => z.length));
  return { links: Math.min(maxPx, Math.ceil(laengste * ZEICHEN_PX) + abstand), zeilen };
}

/**
 * Setzt Beschriftungen an Linienenden so um, dass sie `abstand` voneinander halten und dabei möglichst nah an ihrer Linie
 * bleiben: Zu dichte Nachbarn rücken als Gruppe um ihre gemeinsame Mitte auseinander. `ys` von oben nach unten sortiert.
 */
export function verteileMarken(
  ys: readonly number[],
  abstand: number,
  oben: number,
  unten: number,
): number[] {
  const gruppen: { summe: number; n: number }[] = [];
  ys.forEach((y, i) => {
    let g = { summe: y - i * abstand, n: 1 };
    let vor = gruppen.at(-1);
    while (vor && vor.summe / vor.n > g.summe / g.n) {
      gruppen.pop();
      g = { summe: vor.summe + g.summe, n: vor.n + g.n };
      vor = gruppen.at(-1);
    }
    gruppen.push(g);
  });
  // Grenzen auf derselben verschobenen Achse: so bleiben Abstand und Reihenfolge auch am Rand erhalten.
  const hoechstens = unten - (ys.length - 1) * abstand;
  return gruppen
    .flatMap((g) => Array.from({ length: g.n }, () => Math.min(Math.max(g.summe / g.n, oben), hoechstens)))
    .map((y, i) => y + i * abstand);
}
