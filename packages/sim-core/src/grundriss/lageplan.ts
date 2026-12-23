/**
 * Lageplan: das Haus von oben mit Straße, Hof und Nachbarn (ADR 0014). Die Bebauung folgt dem Haustyp: Blockrand mit Hinterhof,
 * Bremer Reihe mit Gärten, Zeilen im Grünen oder einzelne Häuser. Er liegt in denselben Achsen wie der Grundriss (Straße unten), gedreht wird
 * erst beim Zeichnen. Er zeigt nur, was zum Haustyp gehört, und keinen Hinweis auf die verdeckte Mikrolage (INV-09).
 */
import { type Wurf, wurf } from './geometrie.ts';
import type { Grundriss, Rechteck } from './typen.ts';

export type Punkt = [number, number];

export interface LageplanHaus {
  /** `EIGEN`: das Haus mit deiner Wohnung. */
  art: 'EIGEN' | 'NACHBAR' | 'NEBEN';
  umriss: Punkt[];
  /** Höhe in cm, für den Schatten. */
  hoehe: number;
  /** Firstlinie bei geneigtem Dach. */
  first?: [Punkt, Punkt];
}

export interface Lageplan {
  haeuser: LageplanHaus[];
  /** Die Wohnung im Haus, deckungsgleich mit dem Grundriss. */
  wohnung: Punkt[];
  strassen: Rechteck[];
  wege: Rechteck[];
  /** Grundstücksgrenzen. */
  grenzen: [Punkt, Punkt][];
  baeume: { x: number; y: number; r: number }[];
  /** Mitte des eigenen Hauses. */
  mitte: Punkt;
}

/** So weit reicht der Plan von der Mitte aus (cm); genug für einen gedrehten quadratischen Ausschnitt. */
const WEITE = 6_800;
const GESCHOSSHOEHE = 290;

function rechteck(r: Rechteck): Punkt[] {
  return [
    [r.x, r.y],
    [r.x + r.b, r.y],
    [r.x + r.b, r.y + r.t],
    [r.x, r.y + r.t],
  ];
}

function versetzt(p: readonly Punkt[], dx: number, dy = 0): Punkt[] {
  return p.map(([x, y]) => [x + dx, y + dy]);
}

/** Spiegelt an der Senkrechten x = m. */
function gespiegelt(p: readonly Punkt[], m: number): Punkt[] {
  return p.map(([x, y]): Punkt => [2 * m - x, y]).reverse();
}

function rahmen(p: readonly Punkt[]): Rechteck {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, b: Math.max(...xs) - x, t: Math.max(...ys) - y };
}

interface Haus {
  umriss: Punkt[];
  box: Rechteck;
}

/** Das ganze Haus um die Wohnung: Zweispänner mit gespiegelter Nachbarwohnung, Mehrspänner mit Flur und zweiter Reihe. */
function eigenesHaus(g: Grundriss): Haus {
  const w = rahmen(g.umriss);
  const th = g.treppenhaus;
  const rechts = th.x + th.b / 2 > w.x + w.b / 2;
  if (g.haustyp === 'EINSEITIG') {
    // Treppenhaus im Rücken der Wohnung, dahinter liegt eine zweite Reihe Wohnungen.
    const tiefe = Math.max(260, w.y - th.y);
    const b = w.b * 2;
    const x = rechts ? w.x : w.x - w.b;
    const hinten = tiefe + Math.round(w.t * 0.8);
    const box = { x, y: w.y - hinten, b, t: w.t + hinten };
    return { umriss: rechteck(box), box };
  }
  const innen = rechts ? w.x + w.b : w.x;
  const aussen = rechts ? th.x + th.b : th.x;
  if (g.haustyp === 'REIHENHAUS') {
    // Das Treppenhaus gehört zur vollen Hausbreite, der Anbau liegt schmal dahinter.
    const vorn = g.umriss.filter((p) => p[0] === (rechts ? w.x : w.x + w.b)).map((p) => p[1]);
    const oben = Math.min(...vorn);
    const x0 = Math.min(w.x, th.x) - (rechts ? 0 : 24);
    const x1 = Math.max(w.x + w.b, th.x + th.b) + (rechts ? 24 : 0);
    const anbau = g.umriss.filter((p) => p[1] === w.y).map((p) => p[0]);
    const a0 = Math.min(...anbau);
    const a1 = Math.max(...anbau);
    const umriss: Punkt[] = [
      [a0, w.y],
      [a1, w.y],
      [a1, oben],
      [x1, oben],
      [x1, w.y + w.t],
      [x0, w.y + w.t],
      [x0, oben],
      [a0, oben],
    ];
    return { umriss, box: rahmen(umriss) };
  }
  // Spiegelachse in der Mitte des Treppenhauses.
  const achse = (innen + aussen) / 2;
  const andere = gespiegelt(g.umriss, achse);
  const l = rechts ? g.umriss : andere;
  const r = rechts ? andere : g.umriss;
  const box = rahmen([...l, ...r]);
  if (g.haustyp !== 'FLUEGEL') return { umriss: rechteck(box), box };
  const hofkante = [...new Set(g.umriss.map((p) => p[1]))].sort((a, b) => a - b)[1] as number;
  const fluegel = g.umriss.filter((p) => p[1] === box.y).map((p) => p[0]);
  const tiefe = Math.max(...fluegel) - Math.min(...fluegel);
  // U-Form: Vorderhaus mit Seitenflügeln außen, dazwischen der enge Hof.
  const umriss: Punkt[] = [
    [box.x, box.y],
    [box.x + tiefe, box.y],
    [box.x + tiefe, hofkante],
    [box.x + box.b - tiefe, hofkante],
    [box.x + box.b - tiefe, box.y],
    [box.x + box.b, box.y],
    [box.x + box.b, box.y + box.t],
    [box.x, box.y + box.t],
  ];
  return { umriss, box };
}

function firstVon(b: Rechteck): [Punkt, Punkt] {
  const rand = 60;
  return b.b >= b.t
    ? [
        [b.x + rand, b.y + b.t / 2],
        [b.x + b.b - rand, b.y + b.t / 2],
      ]
    : [
        [b.x + b.b / 2, b.y + rand],
        [b.x + b.b / 2, b.y + b.t - rand],
      ];
}

/** Lageplan zum Grundriss; `zufall` ist ein eigener Strom, zum Beispiel `strom(seed, 'GRUNDRISS', id, 'lageplan')`. */
export function erzeugeLageplan(g: Grundriss, zufall: Parameters<typeof wurf>[0]): Lageplan {
  const w = wurf(zufall);
  const eigen = eigenesHaus(g);
  const b = eigen.box;
  const mitte: Punkt = [b.x + b.b / 2, b.y + b.t / 2];
  const front = b.y + b.t;
  const hoehe = g.geschosse * GESCHOSSHOEHE + 120;
  const links = mitte[0] - WEITE;
  const rechts = mitte[0] + WEITE;
  const plan: Lageplan = {
    haeuser: [{ art: 'EIGEN', umriss: eigen.umriss, hoehe }],
    wohnung: g.umriss,
    strassen: [],
    wege: [],
    grenzen: [],
    baeume: [],
    mitte,
  };
  if (g.haustyp === 'REIHENHAUS') reihe(plan, eigen, hoehe, links, rechts, w);
  else if (front - b.y > 0 && (g.haustyp === 'FLUEGEL' || g.balkon === undefined) && g.geschosse <= 5)
    blockrand(plan, eigen, hoehe, links, rechts, w);
  else offen(plan, eigen, hoehe, links, rechts, w);
  return plan;
}

function strasseVor(
  plan: Lageplan,
  front: number,
  vorgarten: number,
  breite: number,
  links: number,
  rechts: number,
) {
  const y = front + vorgarten + 250;
  plan.strassen.push({ x: links, y, b: rechts - links, t: breite });
  plan.wege.push(
    { x: links, y: y - 250, b: rechts - links, t: 250 },
    { x: links, y: y + breite, b: rechts - links, t: 250 },
  );
  return y + breite + 250 + vorgarten;
}

/** Bremer Reihe: schmale Häuser Wand an Wand, kleiner Vorgarten, hinten lange Gärten. */
function reihe(plan: Lageplan, eigen: Haus, hoehe: number, links: number, rechts: number, w: Wurf) {
  const b = eigen.box;
  const front = b.y + b.t;
  const vorgarten = 300;
  const garten = w.ganz(1_100, 1_700);
  const fuss = b.y - garten;
  for (let k = 1; b.x + k * b.b < rechts; k++)
    plan.haeuser.push(nachbar(versetzt(eigen.umriss, k * b.b), hoehe));
  for (let k = 1; b.x + b.b - k * b.b > links; k++)
    plan.haeuser.push(nachbar(versetzt(eigen.umriss, -k * b.b), hoehe));
  for (let x = b.x - Math.ceil((b.x - links) / b.b) * b.b; x <= rechts; x += b.b) {
    plan.grenzen.push([
      [x, fuss],
      [x, front + vorgarten],
    ]);
    if (w.trifft(5_500))
      plan.baeume.push(baum(x + w.ganz(150, b.b - 150), fuss + w.ganz(200, garten - 500), w, 130, 260));
  }
  plan.grenzen.push([
    [links, fuss],
    [rechts, fuss],
  ]);
  const drueben = strasseVor(plan, front, vorgarten, 700, links, rechts);
  // Gegenüber und hinter den Gärten steht dieselbe Reihe, gespiegelt.
  const spiegel = eigen.umriss.map(([x, y]): Punkt => [x, front + (drueben - front) - (y - front)]).reverse();
  const hinten = eigen.umriss.map(([x, y]): Punkt => [x, 2 * fuss - y]).reverse();
  for (let k = -Math.ceil((b.x - links) / b.b); b.x + k * b.b < rechts; k++)
    for (const u of [spiegel, hinten]) plan.haeuser.push(nachbar(versetzt(u, k * b.b), hoehe));
}

function nachbar(umriss: Punkt[], hoehe: number, first?: [Punkt, Punkt]): LageplanHaus {
  return { art: 'NACHBAR', umriss, hoehe, ...(first ? { first } : {}) };
}

function baum(x: number, y: number, w: Wurf, von: number, bis: number) {
  return { x, y, r: w.ganz(von, bis) };
}

/** Blockrand: Häuser verschiedener Breite schließen aneinander an, dahinter Höfe mit Schuppen und Hinterhaus. */
function blockrand(plan: Lageplan, eigen: Haus, hoehe: number, links: number, rechts: number, w: Wurf) {
  const b = eigen.box;
  const front = b.y + b.t;
  const tief = Math.min(1_350, b.t);
  const fuss = b.y - w.ganz(700, 1_200);
  const zeile = (x: number, breite: number, y: number, nachUnten: boolean) => {
    const t = tief + w.ganz(-120, 120);
    const h = hoehe + w.ganz(-1, 1) * GESCHOSSHOEHE;
    const box = { x, y: nachUnten ? y : y - t, b: breite, t };
    plan.haeuser.push(nachbar(rechteck(box), h, firstVon(box)));
    if (w.trifft(4_500)) {
      const f = {
        x: w.trifft(5_000) ? x : x + breite - 520,
        y: nachUnten ? y + t : box.y - 650,
        b: 520,
        t: 650,
      };
      plan.haeuser.push(nachbar(rechteck(f), h - GESCHOSSHOEHE));
    }
    return breite;
  };
  for (let x = b.x + b.b; x < rechts; ) x += zeile(x, w.ganz(1_300, 2_000), front, false);
  for (let x = b.x; x > links; ) {
    const breite = w.ganz(1_300, 2_000);
    zeile(x - breite, breite, front, false);
    x -= breite;
  }
  const drueben = strasseVor(plan, front, 0, 900, links, rechts);
  for (let x = links - w.ganz(0, 900); x < rechts; ) x += zeile(x, w.ganz(1_300, 2_000), drueben, true);
  // Rückseite des Blocks: die Häuser der Parallelstraße.
  for (let x = links - w.ganz(0, 900); x < rechts; ) {
    const breite = w.ganz(1_300, 2_000);
    const box = { x, y: fuss - 900 - tief, b: breite, t: tief };
    plan.haeuser.push(nachbar(rechteck(box), hoehe, firstVon(box)));
    plan.grenzen.push([
      [x, fuss - 900],
      [x, fuss],
    ]);
    if (w.trifft(6_000)) plan.baeume.push(baum(x + breite / 2, fuss - w.ganz(300, 600), w, 180, 330));
    x += breite;
  }
  plan.grenzen.push(
    [
      [links, fuss],
      [rechts, fuss],
    ],
    [
      [b.x, fuss],
      [b.x, b.y],
    ],
    [
      [b.x + b.b, fuss],
      [b.x + b.b, b.y],
    ],
  );
  for (let x = links + 600; x < rechts; x += w.ganz(1_100, 1_700))
    plan.baeume.push(baum(x, front + 190, w, 170, 260));
}

/** Offene Bauweise: Zeilen oder Einzelhäuser im Grünen, mit Fußwegen und Stellplätzen. */
function offen(plan: Lageplan, eigen: Haus, hoehe: number, links: number, rechts: number, w: Wurf) {
  const b = eigen.box;
  const front = b.y + b.t;
  // Lange Zeile aus mehreren Aufgängen oder einzelnes Haus mit Abstand.
  const zeile = w.trifft(6_000);
  const aufgaenge = zeile ? w.ganz(2, 3) : 1;
  const ab = w.ganz(0, aufgaenge - 1);
  const x0 = b.x - ab * b.b;
  const lang = aufgaenge * b.b;
  for (let k = 0; k < aufgaenge; k++) {
    if (k !== ab) plan.haeuser.push(nachbar(versetzt(eigen.umriss, (k - ab) * b.b), hoehe));
  }
  const luecke = w.ganz(1_000, 1_600);
  const abstand = w.ganz(1_500, 2_100);
  const reihen = [front, b.y - abstand];
  const nebenan = (x: number, unten: number) => {
    const box = { x, y: unten - b.t, b: lang, t: b.t };
    plan.haeuser.push(nachbar(rechteck(box), hoehe + w.ganz(-1, 1) * GESCHOSSHOEHE, firstVon(box)));
  };
  for (const [i, unten] of reihen.entries()) {
    if (i === 1) nebenan(x0, unten);
    for (let x = x0 + lang + luecke; x < rechts; x += lang + luecke) nebenan(x, unten);
    for (let x = x0 - lang - luecke; x + lang > links; x -= lang + luecke) nebenan(x, unten);
  }
  const vorgarten = 650;
  const drueben = strasseVor(plan, front, vorgarten, 650, links, rechts);
  for (let x = x0 - 2 * (lang + luecke) + 500; x < rechts; x += lang + luecke) nebenan(x, drueben + b.t);
  // Zuwege zu den Aufgängen.
  for (let k = 0; k < aufgaenge; k++)
    plan.wege.push({ x: x0 + k * b.b + b.b / 2 - 80, y: front, b: 160, t: vorgarten });
  // Bäume nur im Grün, nicht im Haus.
  const frei = (x: number, y: number, r: number) =>
    plan.haeuser.every((h) => {
      const q = rahmen(h.umriss);
      return x + r < q.x || x - r > q.x + q.b || y + r < q.y || y - r > q.y + q.t;
    });
  for (let k = 0; k < 90; k++) {
    const t = baum(w.ganz(links, rechts), w.ganz(b.y - abstand - b.t - 900, front + 380), w, 170, 380);
    if (frei(t.x, t.y, t.r + 40) && plan.baeume.every((a) => abstandGross(a, t))) plan.baeume.push(t);
    if (plan.baeume.length >= 26) break;
  }
}

function abstandGross(
  a: { x: number; y: number; r: number },
  t: { x: number; y: number; r: number },
): boolean {
  const d = a.r + t.r + 60;
  return (a.x - t.x) * (a.x - t.x) + (a.y - t.y) * (a.y - t.y) > d * d;
}
