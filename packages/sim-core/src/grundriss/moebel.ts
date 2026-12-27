/**
 * Stellt Möbel in die Räume. Das ist mehr als Dekoration: Ob ein Doppelbett mit Platz daneben, ein Sofa oder eine
 * Küchenzeile an die Wand passt, zeigt, ob ein Raum taugt (`schnitt.ts`).
 */
import type { Rohbau } from './bau.ts';
import { enthaelt, fensterZone, rechts, tuerZone, ueberlappt, unten } from './geometrie.ts';
import {
  type Belegung,
  type Moebel,
  type MoebelArt,
  type Raum,
  type Rechteck,
  ZIMMER_ARTEN,
} from './typen.ts';

type Wand = Moebel['wand'];
const WAENDE: readonly Wand[] = ['LINKS', 'RECHTS', 'OBEN', 'UNTEN'];
const SCHRITT = 10;

interface Wunsch {
  art: MoebelArt;
  /** Maß entlang der Wand und Tiefe in den Raum. */
  laenge: number;
  tiefe: number;
  /** Freiraum davor und an den Seiten (links/rechts vom Möbel, mindestens einer davon). */
  vorn?: number;
  daneben?: number;
  /** Hohes Möbel: nicht vor ein Fenster. */
  hoch?: boolean;
  /** Abstand zur Wand, zum Beispiel für den Schreibtisch am Fenster. */
  bewertung?: (r: Rechteck, wand: Wand) => number;
}

interface Lage {
  raum: Raum;
  sperrTuer: Rechteck[];
  sperrFenster: Rechteck[];
  austritt: Rechteck[];
  steht: Moebel[];
  /** Freiräume schon gestellter Möbel. */
  frei: Rechteck[];
}

function anWand(raum: Rechteck, wand: Wand, pos: number, laenge: number, tiefe: number): Rechteck {
  switch (wand) {
    case 'OBEN':
      return { x: raum.x + pos, y: raum.y, b: laenge, t: tiefe };
    case 'UNTEN':
      return { x: raum.x + pos, y: unten(raum) - tiefe, b: laenge, t: tiefe };
    case 'LINKS':
      return { x: raum.x, y: raum.y + pos, b: tiefe, t: laenge };
    case 'RECHTS':
      return { x: rechts(raum) - tiefe, y: raum.y + pos, b: tiefe, t: laenge };
  }
}

function davor(r: Rechteck, wand: Wand, tief: number): Rechteck {
  switch (wand) {
    case 'OBEN':
      return { x: r.x, y: unten(r), b: r.b, t: tief };
    case 'UNTEN':
      return { x: r.x, y: r.y - tief, b: r.b, t: tief };
    case 'LINKS':
      return { x: rechts(r), y: r.y, b: tief, t: r.t };
    case 'RECHTS':
      return { x: r.x - tief, y: r.y, b: tief, t: r.t };
  }
}

/** Die beiden Streifen neben dem Möbel entlang der Wand. */
function seitlich(r: Rechteck, wand: Wand, breite: number): [Rechteck, Rechteck] {
  return wand === 'OBEN' || wand === 'UNTEN'
    ? [
        { x: r.x - breite, y: r.y, b: breite, t: r.t },
        { x: rechts(r), y: r.y, b: breite, t: r.t },
      ]
    : [
        { x: r.x, y: r.y - breite, b: r.b, t: breite },
        { x: r.x, y: unten(r), b: r.b, t: breite },
      ];
}

function lichtFrei(l: Lage, r: Rechteck): boolean {
  return enthaelt(l.raum, r) && !l.steht.some((m) => ueberlappt(m, r));
}

/** Sucht den besten Platz an einer Wand. Reihenfolge und Bewertung sind fest, also ist das Ergebnis reproduzierbar. */
function stelle(l: Lage, w: Wunsch): Moebel | null {
  let beste: { m: Moebel; punkte: number; frei: Rechteck[] } | null = null;
  for (const wand of WAENDE) {
    const wandLaenge = wand === 'OBEN' || wand === 'UNTEN' ? l.raum.b : l.raum.t;
    for (let pos = 0; pos + w.laenge <= wandLaenge; ) {
      const r = anWand(l.raum, wand, pos, w.laenge, w.tiefe);
      const punkte = pruefe(l, w, r, wand);
      if (punkte !== null) {
        const ecke = pos === 0 || pos + w.laenge === wandLaenge ? 6 : 0;
        const gesamt = punkte.punkte + ecke;
        if (!beste || gesamt > beste.punkte)
          beste = { m: { ...r, art: w.art, raum: l.raum.id, wand }, punkte: gesamt, frei: punkte.frei };
      }
      const ende = wandLaenge - w.laenge;
      pos = pos < ende && pos + SCHRITT > ende ? ende : pos + SCHRITT;
    }
  }
  if (!beste) return null;
  l.steht.push(beste.m);
  l.frei.push(...beste.frei);
  return beste.m;
}

function pruefe(l: Lage, w: Wunsch, r: Rechteck, wand: Wand): { punkte: number; frei: Rechteck[] } | null {
  if (!lichtFrei(l, r)) return null;
  if (l.sperrTuer.some((z) => ueberlappt(z, r))) return null;
  if (l.austritt.some((z) => ueberlappt(z, r))) return null;
  if (w.hoch && l.sperrFenster.some((z) => ueberlappt(z, r))) return null;
  if (l.frei.some((z) => ueberlappt(z, r))) return null;
  const frei: Rechteck[] = [];
  if (w.vorn) {
    const z = davor(r, wand, w.vorn);
    if (!lichtFrei(l, z)) return null;
    frei.push(z);
  }
  let punkte = 0;
  if (w.daneben) {
    const seiten = seitlich(r, wand, w.daneben).filter((z) => lichtFrei(l, z));
    if (seiten.length === 0) return null;
    frei.push(...seiten);
    punkte += seiten.length * 14;
  }
  punkte += w.bewertung?.(r, wand) ?? 0;
  // Vor dem Fenster steht ein niedriges Möbel zur Not, besser aber nicht.
  if (l.sperrFenster.some((z) => ueberlappt(z, r))) punkte -= 12;
  return { punkte, frei };
}

function abstand(a: Rechteck, b: Rechteck): number {
  const dx = Math.abs(a.x + a.b / 2 - (b.x + b.b / 2));
  const dy = Math.abs(a.y + a.t / 2 - (b.y + b.t / 2));
  return dx + dy;
}

/** Freistehendes Möbel: Rasterposition mit dem größten Abstand zu allem, was schon steht. */
function stelleFrei(
  l: Lage,
  art: MoebelArt,
  b: number,
  t: number,
  luft: number,
  wert: (r: Rechteck) => number,
): Moebel | null {
  let beste: { r: Rechteck; punkte: number } | null = null;
  for (let y = l.raum.y + luft; y + t + luft <= unten(l.raum); y += SCHRITT)
    for (let x = l.raum.x + luft; x + b + luft <= rechts(l.raum); x += SCHRITT) {
      const r = { x, y, b, t };
      const gross = { x: x - luft, y: y - luft, b: b + 2 * luft, t: t + 2 * luft };
      if (l.steht.some((m) => ueberlappt(m, gross)) || l.sperrTuer.some((z) => ueberlappt(z, r))) continue;
      if (l.austritt.some((z) => ueberlappt(z, r))) continue;
      const punkte = wert(r);
      if (!beste || punkte > beste.punkte) beste = { r, punkte };
    }
  if (!beste) return null;
  const m: Moebel = { ...beste.r, art, raum: l.raum.id, wand: 'OBEN' };
  l.steht.push(m);
  return m;
}

function lageVon(bau: Rohbau, raum: Raum): Lage {
  const tueren = bau.tueren.filter((t) => t.von === raum.id || t.nach === raum.id);
  const fenster = bau.fenster.filter((f) => f.raum === raum.id);
  return {
    raum,
    sperrTuer: tueren.map((t) => tuerZone(t, raum)),
    sperrFenster: fenster.map((f) => fensterZone(f, 45)),
    austritt: fenster.filter((f) => f.art === 'BALKONTUER').map((f) => fensterZone(f, 80)),
    steht: [],
    frei: [],
  };
}

function schlafen(l: Lage): void {
  const fensterwand = new Set<string>(
    l.sperrFenster.map((z) => (z.y < l.raum.y ? 'OBEN' : unten(z) > unten(l.raum) ? 'UNTEN' : 'S')),
  );
  const bett = stelle(l, {
    art: 'DOPPELBETT',
    laenge: 180,
    tiefe: 205,
    daneben: 60,
    vorn: 40,
    bewertung: (_, wand) => (fensterwand.has(wand) ? -20 : 0),
  });
  if (!bett) stelle(l, { art: 'BETT', laenge: 200, tiefe: 90, vorn: 60 });
  for (const laenge of [240, 200, 150, 100])
    if (stelle(l, { art: 'SCHRANK', laenge, tiefe: 60, vorn: 60, hoch: true })) break;
}

function zimmer(l: Lage): void {
  const amFenster = (r: Rechteck) =>
    l.sperrFenster.length === 0 ? 0 : -Math.min(...l.sperrFenster.map((z) => abstand(z, r))) / 20;
  stelle(l, { art: 'BETT', laenge: 200, tiefe: 90, vorn: 60, bewertung: (r) => -amFenster(r) });
  stelle(l, { art: 'SCHREIBTISCH', laenge: 120, tiefe: 60, vorn: 60, bewertung: (r) => amFenster(r) + 12 });
  stelle(l, { art: 'SCHRANK', laenge: 100, tiefe: 60, vorn: 60, hoch: true });
}

function wohnen(l: Lage, mitKueche: boolean): void {
  if (mitKueche) kuechenzeile(l, [300, 260, 220]);
  const gross = l.raum.b * l.raum.t;
  const sofa = stelle(l, {
    art: 'SOFA',
    laenge: gross > 190_000 ? 230 : 190,
    tiefe: 90,
    vorn: 100,
    bewertung: (_, wand) => (wand === 'LINKS' || wand === 'RECHTS' ? 8 : 0),
  });
  if (sofa) {
    const vor = davor(sofa, sofa.wand, 105);
    const quer = sofa.wand === 'OBEN' || sofa.wand === 'UNTEN';
    const tb = quer ? 110 : 60;
    const tt = quer ? 60 : 110;
    const tisch: Moebel = {
      art: 'COUCHTISCH',
      raum: l.raum.id,
      wand: sofa.wand,
      x: Math.round(vor.x + (vor.b - tb) / 2),
      y: Math.round(vor.y + (vor.t - tt) / 2),
      b: tb,
      t: tt,
    };
    l.steht.push(tisch);
    const gegen: Record<Wand, Wand> = { OBEN: 'UNTEN', UNTEN: 'OBEN', LINKS: 'RECHTS', RECHTS: 'LINKS' };
    stelle(l, {
      art: 'REGAL',
      laenge: 160,
      tiefe: 40,
      vorn: 60,
      hoch: true,
      bewertung: (r, wand) => (wand === gegen[sofa.wand] ? 25 : 0) - abstand(r, sofa) / 60,
    });
  }
  if (gross > 175_000 || mitKueche) {
    const zurZeile = l.steht.find((m) => m.art === 'KUECHENZEILE');
    const wert = (r: Rechteck) => (zurZeile ? -abstand(r, zurZeile) : sofa ? abstand(r, sofa) : 0);
    stelleFrei(l, 'ESSTISCH', 140, 80, 55, wert) ??
      stelleFrei(l, 'ESSTISCH', 80, 140, 55, wert) ??
      stelleFrei(l, 'ESSTISCH', 80, 80, 45, wert);
  }
}

function kuechenzeile(l: Lage, laengen: readonly number[]): void {
  for (const laenge of laengen) if (stelle(l, { art: 'KUECHENZEILE', laenge, tiefe: 60, vorn: 90 })) return;
}

function kueche(l: Lage): void {
  kuechenzeile(l, [360, 330, 300, 270, 240, 210, 180, 150]);
  // Zweite Zeile gegenüber, wenn der Raum breit genug ist, sonst ein kleiner Tisch.
  if (l.raum.b * l.raum.t > 95_000)
    stelleFrei(l, 'ESSTISCH', 80, 80, 50, (r) => Math.min(...l.steht.map((m) => abstand(m, r))));
  else stelle(l, { art: 'KUECHENZEILE', laenge: 120, tiefe: 60, vorn: 90 });
}

function bad(l: Lage): void {
  const wanne =
    stelle(l, { art: 'WANNE', laenge: 170, tiefe: 75, vorn: 45 }) ??
    stelle(l, { art: 'DUSCHE', laenge: 90, tiefe: 90, vorn: 45 }) ??
    stelle(l, { art: 'DUSCHE', laenge: 80, tiefe: 80 });
  stelle(l, { art: 'WASCHTISCH', laenge: 60, tiefe: 48, vorn: 55 });
  stelle(l, { art: 'WC', laenge: 40, tiefe: 58, vorn: 45 });
  if (wanne?.art === 'WANNE') stelle(l, { art: 'DUSCHE', laenge: 90, tiefe: 90, vorn: 45 });
}

/** Möbel für alle Räume; Flur und Kammer bleiben leer. */
export function moebliere(bau: Rohbau): Moebel[] {
  const alle: Moebel[] = [];
  for (const raum of bau.raeume) {
    const l = lageVon(bau, raum);
    if (raum.art === 'SCHLAFEN') schlafen(l);
    else if (raum.art === 'ZIMMER') zimmer(l);
    else if (raum.art === 'WOHNEN') wohnen(l, false);
    else if (raum.art === 'WOHNKUECHE') wohnen(l, true);
    else if (raum.art === 'KUECHE') kueche(l);
    else if (raum.art === 'BAD') bad(l);
    alle.push(...l.steht);
  }
  const k = bau.balkon;
  if (k) {
    const d = Math.min(60, k.t - 50, k.b - 110);
    if (d >= 40)
      alle.push({
        art: 'BALKONTISCH',
        raum: k.raum,
        wand: 'OBEN',
        x: Math.round(Math.min(k.x + k.b * 0.7 - d / 2, k.x + k.b - d - 52)),
        y: Math.round(k.y + (k.t - d) / 2),
        b: d,
        t: d,
      });
  }
  return alle;
}

/** Fest eingebaut: bleibt auch in einer leeren Wohnung. */
const SANITAER: ReadonlySet<MoebelArt> = new Set<MoebelArt>(['WANNE', 'DUSCHE', 'WC', 'WASCHTISCH']);

/**
 * Was die Zeichnung zeigt. `Grundriss.moebel` bleibt vollständig, denn der Schnitt fragt, ob die Möbel Platz hätten. Gezeichnet wird
 * nur, was fest ist: das Bad und die Küchenzeile, wenn jemand dort wohnt oder sie zur Wohnung gehört. Alle Möbel nur auf Wunsch
 * (Akademie: Was passt hinein?).
 */
export function einrichtung(moebel: readonly Moebel[], b: Belegung): Moebel[] {
  if (b.moebliert) return [...moebel];
  const kueche = b.bewohnt || b.einbaukueche;
  return moebel.filter((m) => SANITAER.has(m.art) || (kueche && m.art === 'KUECHENZEILE'));
}

export function istZimmer(r: Raum): boolean {
  return ZIMMER_ARTEN.includes(r.art);
}
