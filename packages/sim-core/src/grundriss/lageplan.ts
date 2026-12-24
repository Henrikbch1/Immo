/**
 * Lageplan: das Haus von oben mit Straße, Hof und Nachbarn (ADR 0014). Die Bebauung folgt dem Haustyp: Blockrand mit Hinterhof,
 * Bremer Reihe mit Gärten, Zeilen im Grünen oder einzelne Häuser. Er liegt in denselben Achsen wie der Grundriss (Straße unten), gedreht wird
 * erst beim Zeichnen. Er zeigt nur, was zum Haustyp gehört, und keinen Hinweis auf die verdeckte Mikrolage (INV-09).
 */
import { type Wurf, wurf } from './geometrie.ts';
import type { Grundriss, Rechteck } from './typen.ts';

export type Punkt = [number, number];

/** Dachfarben wie auf einem Luftbild: Ziegel, Schiefer, Kupfer; auf flachen Dächern Kies oder Grün. */
export const DACHFARBEN = ['ZIEGEL', 'ROT', 'BRAUN', 'SCHIEFER', 'OCKER', 'KUPFER', 'KIES', 'GRUEN'] as const;
export type Dachfarbe = (typeof DACHFARBEN)[number];

export interface LageplanHaus {
  /** `EIGEN`: das Haus mit deiner Wohnung. `AUFGANG`: ein weiterer Aufgang desselben Gebäudes. */
  art: 'EIGEN' | 'AUFGANG' | 'NACHBAR';
  umriss: Punkt[];
  /** Höhe in cm, für den Schatten. */
  hoehe: number;
  /** Fläche unter dem Satteldach; der First läuft in der Mitte längs. Fehlt bei flachem Dach. */
  sattel?: Rechteck;
  farbe: Dachfarbe;
}

export interface LageplanBaum {
  x: number;
  y: number;
  r: number;
  /** Grünton: 0 hell, 1 mittel, 2 dunkel. */
  ton: 0 | 1 | 2;
}

export const BEBAUUNGEN = ['REIHE', 'BLOCKRAND', 'OFFEN'] as const;
export type Bebauung = (typeof BEBAUUNGEN)[number];

export interface Lageplan {
  /** Geschlossene Reihe, Blockrand oder einzelne Häuser im Grünen. */
  bebauung: Bebauung;
  haeuser: LageplanHaus[];
  /** Die Wohnung im Haus, deckungsgleich mit dem Grundriss. */
  wohnung: Punkt[];
  strassen: Rechteck[];
  wege: Rechteck[];
  /** Grundstücksgrenzen. */
  grenzen: [Punkt, Punkt][];
  baeume: LageplanBaum[];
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
  /** Vorderhaus unter dem Hauptdach, ohne Anbau und Seitenflügel. */
  sattel: Rechteck;
}

/** Der Teil des Hauses, der über die volle Breite geht. */
function vorderhaus(umriss: readonly Punkt[]): Rechteck {
  const box = rahmen(umriss);
  const ab = Math.max(...umriss.map((p) => p[1]).filter((y) => y < box.y + box.t));
  return { ...box, y: ab, t: box.y + box.t - ab };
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
    return { umriss: rechteck(box), box, sattel: box };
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
    return { umriss, box: rahmen(umriss), sattel: { x: x0, y: oben, b: x1 - x0, t: w.y + w.t - oben } };
  }
  // Spiegelachse in der Mitte des Treppenhauses.
  const achse = (innen + aussen) / 2;
  const andere = gespiegelt(g.umriss, achse);
  const l = rechts ? g.umriss : andere;
  const r = rechts ? andere : g.umriss;
  const box = rahmen([...l, ...r]);
  if (g.haustyp !== 'FLUEGEL') return { umriss: rechteck(box), box, sattel: box };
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
  return { umriss, box, sattel: { x: box.x, y: hofkante, b: box.b, t: box.y + box.t - hofkante } };
}

/**
 * Lageplan zum Grundriss; `zufall` ist ein eigener Strom, zum Beispiel `strom(seed, 'GRUNDRISS', id, 'lageplan')`. Beim
 * Mehrfamilienhaus steht das Haus schon fest, `hausUmriss` sind dann seine Außenkanten.
 */
export function erzeugeLageplan(
  g: Grundriss,
  zufall: Parameters<typeof wurf>[0],
  hausUmriss?: Punkt[],
): Lageplan {
  const w = wurf(zufall);
  const eigen =
    hausUmriss && g.haustyp !== 'REIHENHAUS'
      ? { umriss: hausUmriss, box: rahmen(hausUmriss), sattel: vorderhaus(hausUmriss) }
      : eigenesHaus(g);
  const b = eigen.box;
  const mitte: Punkt = [b.x + b.b / 2, b.y + b.t / 2];
  const front = b.y + b.t;
  const hoehe = g.geschosse * GESCHOSSHOEHE + 120;
  const links = mitte[0] - WEITE;
  const rechts = mitte[0] + WEITE;
  const plan: Lageplan = {
    bebauung: 'OFFEN',
    haeuser: [haus('EIGEN', eigen.umriss, hoehe, eigen.sattel)],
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
  pflanze(plan);
  faerbe(plan, g, w);
  return plan;
}

/** Bäume stehen im Grünen, nie auf einem Dach oder der Fahrbahn. */
function pflanze(plan: Lageplan) {
  const boxen = [...plan.haeuser.flatMap((h) => rahmenTeile(h)), ...plan.strassen];
  plan.baeume = plan.baeume.filter((b) =>
    boxen.every((q) => {
      const dx = b.x - Math.max(q.x, Math.min(b.x, q.x + q.b));
      const dy = b.y - Math.max(q.y, Math.min(b.y, q.y + q.t));
      // Die Krone darf etwas über die Traufe ragen.
      return dx * dx + dy * dy > (b.r * b.r) / 2;
    }),
  );
}

/** Ein Haus als Rechtecke: das Vorderhaus und, was dahinter herausragt. */
function rahmenTeile(h: LageplanHaus): Rechteck[] {
  const box = rahmen(h.umriss);
  if (!h.sattel || h.umriss.length === 4) return [box];
  const hinten = h.umriss.filter((p) => p[1] === box.y || p[1] === box.y + box.t);
  const xs = hinten.map((p) => p[0]);
  const x = Math.min(...xs);
  return [h.sattel, { x, y: box.y, b: Math.max(...xs) - x, t: box.t }];
}

/** Sattel: meist Ziegel, in der Reihe wechselnd; flache Dächer mit Kies oder begrünt. Aufgänge desselben Hauses sind gleich. */
function faerbe(plan: Lageplan, g: Grundriss, w: Wurf) {
  // Ab sechs Geschossen ist das Dach flach, darunter in offener Bauweise manchmal die ganze Siedlung.
  const flach = g.geschosse >= 6 || (plan.bebauung === 'OFFEN' && w.trifft(3_500));
  const farbe = (): Dachfarbe =>
    flach
      ? w.aus(['KIES', 'KIES', 'GRUEN', 'SCHIEFER'] as const)
      : w.aus([
          'ZIEGEL',
          'ZIEGEL',
          'ROT',
          'ROT',
          'BRAUN',
          'SCHIEFER',
          'SCHIEFER',
          'OCKER',
          'KUPFER',
        ] as const);
  const eigene = farbe();
  for (const h of plan.haeuser) {
    if (flach) delete h.sattel;
    h.farbe = h.art === 'NACHBAR' ? farbe() : eigene;
  }
  for (const b of plan.baeume) b.ton = w.ganz(0, 2) as LageplanBaum['ton'];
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
  plan.bebauung = 'REIHE';
  const schieb = (r: Rechteck, dx: number): Rechteck => ({ ...r, x: r.x + dx });
  for (let k = 1; b.x + k * b.b < rechts; k++)
    plan.haeuser.push(haus('NACHBAR', versetzt(eigen.umriss, k * b.b), hoehe, schieb(eigen.sattel, k * b.b)));
  for (let k = 1; b.x + b.b - k * b.b > links; k++)
    plan.haeuser.push(
      haus('NACHBAR', versetzt(eigen.umriss, -k * b.b), hoehe, schieb(eigen.sattel, -k * b.b)),
    );
  for (let x = b.x - Math.ceil((b.x - links) / b.b) * b.b; x <= rechts; x += b.b) {
    plan.grenzen.push([
      [x, fuss],
      [x, front + vorgarten],
    ]);
    if (w.trifft(7_000))
      plan.baeume.push(baum(x + w.ganz(150, b.b - 150), fuss + w.ganz(200, garten - 500), w, 130, 260));
    // Busch im Vorgarten und Baum im Garten gegenüber.
    if (w.trifft(5_000)) plan.baeume.push(baum(x + w.ganz(100, b.b - 100), front + 170, w, 70, 105));
    if (w.trifft(6_000))
      plan.baeume.push(baum(x + w.ganz(150, b.b - 150), fuss - w.ganz(200, garten - 500), w, 130, 260));
  }
  plan.grenzen.push([
    [links, fuss],
    [rechts, fuss],
  ]);
  const drueben = strasseVor(plan, front, vorgarten, 700, links, rechts);
  // Gegenüber und hinter den Gärten steht dieselbe Reihe, gespiegelt.
  const spiegel = eigen.umriss.map(([x, y]): Punkt => [x, front + (drueben - front) - (y - front)]).reverse();
  const hinten = eigen.umriss.map(([x, y]): Punkt => [x, 2 * fuss - y]).reverse();
  const d = eigen.sattel;
  const dachSpiegel = { ...d, y: drueben + front - d.y - d.t };
  const dachHinten = { ...d, y: 2 * fuss - d.y - d.t };
  for (let k = -Math.ceil((b.x - links) / b.b); b.x + k * b.b < rechts; k++)
    for (const [u, dach] of [
      [spiegel, dachSpiegel],
      [hinten, dachHinten],
    ] as const)
      plan.haeuser.push(haus('NACHBAR', versetzt(u, k * b.b), hoehe, schieb(dach, k * b.b)));
}

/** Die Farbe folgt am Ende in `faerbe`. */
function haus(art: LageplanHaus['art'], umriss: Punkt[], hoehe: number, sattel: Rechteck): LageplanHaus {
  return { art, umriss, hoehe, sattel, farbe: 'ZIEGEL' };
}

function kasten(box: Rechteck, hoehe: number): LageplanHaus {
  return haus('NACHBAR', rechteck(box), hoehe, box);
}

function baum(x: number, y: number, w: Wurf, von: number, bis: number): LageplanBaum {
  return { x, y, r: w.ganz(von, bis), ton: 1 };
}

/** Blockrand: Häuser verschiedener Breite schließen aneinander an, dahinter Höfe mit Schuppen und Hinterhaus. */
function blockrand(plan: Lageplan, eigen: Haus, hoehe: number, links: number, rechts: number, w: Wurf) {
  plan.bebauung = 'BLOCKRAND';
  const b = eigen.box;
  const front = b.y + b.t;
  const tief = Math.min(1_350, b.t);
  const fuss = b.y - w.ganz(700, 1_200);
  const zeile = (x: number, breite: number, y: number, nachUnten: boolean) => {
    const t = tief + w.ganz(-120, 120);
    const h = hoehe + w.ganz(-1, 1) * GESCHOSSHOEHE;
    const box = { x, y: nachUnten ? y : y - t, b: breite, t };
    plan.haeuser.push(kasten(box, h));
    if (w.trifft(4_500)) {
      const f = {
        x: w.trifft(5_000) ? x : x + breite - 520,
        y: nachUnten ? y + t : box.y - 650,
        b: 520,
        t: 650,
      };
      plan.haeuser.push(kasten(f, h - GESCHOSSHOEHE));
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
    plan.haeuser.push(kasten(box, hoehe));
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
  // Straßenbäume am Bordstein, auf beiden Seiten; dazu Bäume in den Höfen.
  for (const y of [front + 140, drueben - 140])
    for (let x = links + w.ganz(300, 900); x < rechts; x += w.ganz(700, 1_100))
      plan.baeume.push(baum(x, y, w, 95, 135));
  for (let x = links + w.ganz(200, 700); x < rechts; x += w.ganz(600, 1_300))
    plan.baeume.push(baum(x, fuss + w.ganz(120, 420), w, 130, 260));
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
    if (k !== ab) {
      const dx = (k - ab) * b.b;
      plan.haeuser.push(
        haus('AUFGANG', versetzt(eigen.umriss, dx), hoehe, { ...eigen.sattel, x: eigen.sattel.x + dx }),
      );
    }
  }
  const luecke = w.ganz(1_000, 1_600);
  const abstand = w.ganz(1_500, 2_100);
  const reihen = [front, b.y - abstand];
  const nebenan = (x: number, unten: number) => {
    const box = { x, y: unten - b.t, b: lang, t: b.t };
    plan.haeuser.push(kasten(box, hoehe + w.ganz(-1, 1) * GESCHOSSHOEHE));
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
  for (let k = 0; k < 160; k++) {
    const t = baum(w.ganz(links, rechts), w.ganz(b.y - abstand - b.t - 900, front + 380), w, 170, 380);
    if (frei(t.x, t.y, t.r + 40) && plan.baeume.every((a) => abstandGross(a, t))) plan.baeume.push(t);
    if (plan.baeume.length >= 48) break;
  }
}

function abstandGross(
  a: { x: number; y: number; r: number },
  t: { x: number; y: number; r: number },
): boolean {
  const d = a.r + t.r + 60;
  return (a.x - t.x) * (a.x - t.x) + (a.y - t.y) * (a.y - t.y) > d * d;
}
