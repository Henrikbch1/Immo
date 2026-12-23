/** Kleine Geometriehelfer für Grundriss und Möbel (Zentimeter, achsparallele Rechtecke). */
import type { Zufall } from '../kern/zufall.ts';
import { TUER_B, TUER_PLATZ } from './masse.ts';
import type { Fenster, Oeffnung, Raum, Rechteck, Tuer } from './typen.ts';

const EINS = 10_000;

/** Laufende Ziehungen aus einem Strom: jede Frage nimmt die nächste Nummer. */
export interface Wurf {
  ganz: (min: number, max: number) => number;
  /** Trifft mit der Wahrscheinlichkeit `bp`. */
  trifft: (bp: number) => boolean;
  aus: <T>(liste: readonly T[]) => T;
}

export function wurf(z: Zufall): Wurf {
  let k = 0;
  const ganz = (min: number, max: number) => z.ganz(Math.min(min, max), Math.max(min, max), k++);
  return {
    ganz,
    trifft: (bp) => ganz(0, EINS - 1) < bp,
    aus: (liste) => liste[ganz(0, liste.length - 1)] as (typeof liste)[number],
  };
}

export function rechts(r: Rechteck): number {
  return r.x + r.b;
}

export function unten(r: Rechteck): number {
  return r.y + r.t;
}

export function flaeche(r: Rechteck): number {
  return r.b * r.t;
}

export function teile(r: Raum): Rechteck[] {
  return r.dazu ? [r, ...r.dazu] : [r];
}

/** Grundfläche eines Raums in cm² über alle Teile; Überlappung zählt einmal. */
export function raumFlaeche(r: Raum): number {
  const liste = teile(r);
  let summe = 0;
  liste.forEach((p, i) => {
    summe += flaeche(p);
    for (const q of liste.slice(i + 1)) {
      const ux = Math.max(0, Math.min(rechts(p), rechts(q)) - Math.max(p.x, q.x));
      const uy = Math.max(0, Math.min(unten(p), unten(q)) - Math.max(p.y, q.y));
      summe -= ux * uy;
    }
  });
  return summe;
}

export function ueberlappt(a: Rechteck, b: Rechteck, luft = 0): boolean {
  return a.x < rechts(b) + luft && b.x < rechts(a) + luft && a.y < unten(b) + luft && b.y < unten(a) + luft;
}

export function enthaelt(a: Rechteck, b: Rechteck): boolean {
  return b.x >= a.x && b.y >= a.y && rechts(b) <= rechts(a) && unten(b) <= unten(a);
}

/** Größter Abstand, der noch als gemeinsame Wand gilt. */
const WAND_MAX = 45;

export interface GemeinsameWand {
  lage: 'W' | 'S';
  /** Anfang und Ende des gemeinsamen Stücks entlang der Wand. */
  von: number;
  bis: number;
  /** Lage quer zur Wand: Anfang und Dicke. */
  ab: number;
  dicke: number;
  /** Liegt `b` in Richtung größerer Koordinate? */
  richtung: 1 | -1;
}

/** Wand, die zwei Rechtecke teilen (Abstand höchstens 45 cm), sonst null. */
export function gemeinsameWand(a: Rechteck, b: Rechteck): GemeinsameWand | null {
  const x0 = Math.max(a.x, b.x);
  const x1 = Math.min(rechts(a), rechts(b));
  const y0 = Math.max(a.y, b.y);
  const y1 = Math.min(unten(a), unten(b));
  if (x1 > x0) {
    const drunter = b.y - unten(a);
    if (drunter >= 0 && drunter <= WAND_MAX)
      return { lage: 'W', von: x0, bis: x1, ab: unten(a), dicke: drunter, richtung: 1 };
    const drueber = a.y - unten(b);
    if (drueber >= 0 && drueber <= WAND_MAX)
      return { lage: 'W', von: x0, bis: x1, ab: unten(b), dicke: drueber, richtung: -1 };
  }
  if (y1 > y0) {
    const daneben = b.x - rechts(a);
    if (daneben >= 0 && daneben <= WAND_MAX)
      return { lage: 'S', von: y0, bis: y1, ab: rechts(a), dicke: daneben, richtung: 1 };
    const davor = a.x - rechts(b);
    if (davor >= 0 && davor <= WAND_MAX)
      return { lage: 'S', von: y0, bis: y1, ab: rechts(b), dicke: davor, richtung: -1 };
  }
  return null;
}

/** Öffnung der Breite `breite` ab `pos` entlang einer Wand. */
export function oeffnung(
  w: Pick<GemeinsameWand, 'lage' | 'ab' | 'dicke'>,
  pos: number,
  breite: number,
): Oeffnung {
  return w.lage === 'W'
    ? { lage: 'W', x: pos, y: w.ab, b: breite, t: w.dicke }
    : { lage: 'S', x: w.ab, y: pos, b: w.dicke, t: breite };
}

/** Längste gemeinsame Wand zwischen zwei Räumen über alle Teilrechtecke. */
export function besteWand(a: Raum, b: Raum): GemeinsameWand | null {
  let beste: GemeinsameWand | null = null;
  for (const p of teile(a))
    for (const q of teile(b)) {
      const w = gemeinsameWand(p, q);
      if (w && (!beste || w.bis - w.von > beste.bis - beste.von)) beste = w;
    }
  return beste;
}

/** Tür von `a` nach `b`: in der Ecke, damit Stellwand bleibt, das Blatt öffnet in den Raum `b`. Null ohne genug Wand. */
export function tuerZwischen(
  a: Raum,
  b: Raum,
  w: Wurf,
  wunsch: {
    art?: Tuer['art'];
    breite?: number;
    mitte?: boolean;
    belegt?: readonly Tuer[];
    /** Die Tür liegt an dem Ende der Wand, das diesem Raum näher ist (kurze Wege, nie an der Fassade). */
    nahe?: Rechteck;
  } = {},
): Tuer | null {
  const wand = besteWand(a, b);
  const art = wunsch.art ?? 'TUER';
  const breite = wunsch.breite ?? TUER_B;
  if (!wand || wand.bis - wand.von < Math.max(TUER_PLATZ, breite + 16)) return null;
  const frei = 10;
  const lage = [wand.von + frei, wand.bis - frei - breite];
  const mitte = Math.floor((wand.von + wand.bis - breite) / 2);
  const wuerfel = w.trifft(5_000);
  const ziel = wunsch.nahe;
  const mitteZiel = ziel ? (wand.lage === 'W' ? ziel.x + ziel.b / 2 : ziel.y + ziel.t / 2) : 0;
  const amAnfang = ziel ? mitteZiel < (wand.von + wand.bis) / 2 : wuerfel;
  const folge = wunsch.mitte ? [mitte] : amAnfang ? [lage[0], lage[1], mitte] : [lage[1], lage[0], mitte];
  for (const pos of folge as number[]) {
    const o = oeffnung(wand, pos, breite);
    // Zwei Türen gegenüber dürfen sich treffen, nebeneinander in derselben Wand nicht.
    if (wunsch.belegt?.some((t) => t.lage === o.lage && ueberlappt(t, o, 8))) continue;
    const band = pos <= mitte ? 'ANFANG' : 'ENDE';
    return { ...o, von: a.id, nach: b.id, art, band, auf: wand.richtung };
  }
  return null;
}

/** Fläche, die vor einer Tür in einem Raum frei bleiben muss (Aufschlag beziehungsweise Durchgang). */
export function tuerZone(t: Tuer, raum: Rechteck): Rechteck {
  const tief = t.art === 'TUER' ? (t.lage === 'W' ? t.b : t.t) : 70;
  if (t.lage === 'W') {
    const unterhalb = raum.y >= t.y;
    return { x: t.x, y: unterhalb ? t.y : t.y + t.t - tief - t.t, b: t.b, t: tief + t.t };
  }
  const rechtsVon = raum.x >= t.x;
  return { x: rechtsVon ? t.x : t.x + t.b - tief - t.b, y: t.y, b: tief + t.b, t: t.t };
}

/** Streifen vor einem Fenster: Hohe Möbel dürfen dort nicht stehen, vor einer Balkontür gar nichts. */
export function fensterZone(f: Fenster, tief: number): Rechteck {
  switch (f.seite) {
    case 'HOF':
      return { x: f.x, y: f.y, b: f.b, t: f.t + tief };
    case 'STRASSE':
      return { x: f.x, y: f.y - tief, b: f.b, t: f.t + tief };
    case 'LINKS':
      return { x: f.x, y: f.y, b: f.b + tief, t: f.t };
    case 'RECHTS':
      return { x: f.x - tief, y: f.y, b: f.b + tief, t: f.t };
  }
}
