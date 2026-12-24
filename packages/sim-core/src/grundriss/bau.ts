/** Gemeinsamer Baukasten der Haustypen: Räume sammeln, Türen, Fenster und Balkon setzen. */
import type { Baujahrklasse } from '../bewertung/parameter.ts';
import {
  gemeinsameWand,
  oeffnung,
  rechts,
  teile,
  tuerZwischen,
  ueberlappt,
  unten,
  type Wurf,
} from './geometrie.ts';
import { AUSSENWAND, EINGANG_B, FENSTER_B, TUER_PLATZ, WAND, ZIEL } from './masse.ts';
import {
  type Balkon,
  type Fenster,
  type Haustyp,
  type Raum,
  type RaumArt,
  type Rechteck,
  type Seite,
  type Tuer,
  ZIMMER_ARTEN,
} from './typen.ts';

/** Was der Generator über die Wohnung weiß: nur öffentliche Angaben aus dem Exposé. */
export interface Auftrag {
  flaecheM2x100: number;
  baujahr: number;
  klasse: Baujahrklasse;
  zimmer: number;
  /** Nur im Mehrfamilienhaus: Alle Wohnungen eines Hauses teilen sich Tiefe und Lage des Treppenhauses. */
  haus?: { tiefe: number; treppe: 'HOF' | 'STRASSE' };
}

/** Rohbau einer Variante, noch ohne Möbel und Himmelsrichtung. */
export interface Rohbau {
  haustyp: Haustyp;
  umriss: [number, number][];
  raeume: Raum[];
  tueren: Tuer[];
  fenster: Fenster[];
  balkon?: Balkon;
  treppenhaus: Rechteck;
}

export function raum(id: string, art: RaumArt, x: number, y: number, b: number, t: number): Raum {
  return { id, art, x: Math.round(x), y: Math.round(y), b: Math.round(b), t: Math.round(t) };
}

/** Rechteckiger oder L-förmiger Umriss um die lichten Räume. */
export function rahmen(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

/**
 * Teilt eine Zeile der Breite `breite` und Tiefe `tiefe` nach Zielgrößen auf. Bad und Küche behalten ihre Obergrenze, den Rest
 * teilen sich die Zimmer.
 */
export function teileZeile(
  arten: readonly { id: string; art: RaumArt }[],
  breite: number,
  tiefe: number,
  grenzen: Readonly<Partial<Record<RaumArt, number>>>,
  w: Wurf,
): number[] {
  const licht = breite - (arten.length - 1) * WAND;
  const wunsch = arten.map((a) => ((ZIEL[a.art] * 100) / tiefe) * (w.ganz(88, 114) / 100));
  const fest = arten.map(() => false);
  const b = arten.map(() => 0);
  for (let runde = 0; runde < arten.length; runde++) {
    let frei = licht;
    let summe = 0;
    arten.forEach((_, i) => {
      if (fest[i]) frei -= b[i] as number;
      else summe += wunsch[i] as number;
    });
    let neu = false;
    arten.forEach((a, i) => {
      if (fest[i]) return;
      b[i] = Math.floor((frei * (wunsch[i] as number)) / summe);
      const max = grenzen[a.art];
      if (max !== undefined && (b[i] as number) > max && arten.length > 1) {
        b[i] = max;
        fest[i] = true;
        neu = true;
      }
    });
    if (!neu) break;
  }
  // Rundungsrest in den größten Raum.
  const rest = licht - b.reduce((s, x) => s + x, 0);
  const groesster = b.indexOf(Math.max(...b));
  b[groesster] = (b[groesster] as number) + rest;
  return b;
}

/** Legt eine Zeile von links nach rechts. */
export function legeZeile(
  arten: readonly { id: string; art: RaumArt }[],
  breiten: readonly number[],
  x0: number,
  y: number,
  tiefe: number,
): Raum[] {
  let x = x0;
  return arten.map((a, i) => {
    const r = raum(a.id, a.art, x, y, breiten[i] as number, tiefe);
    x += (breiten[i] as number) + WAND;
    return r;
  });
}

/** Fenster eines Raums an einer Außenseite; breite Räume bekommen zwei. Bäder bekommen ein kleines. */
export function setzeFenster(
  r: Raum,
  seite: Seite,
  klasse: Baujahrklasse,
  w: Wurf,
  aussen: number = AUSSENWAND[klasse],
): Fenster[] {
  const laengs = seite === 'HOF' || seite === 'STRASSE';
  const licht = laengs ? r.b : r.t;
  const ab = laengs ? r.x : r.y;
  const quer =
    seite === 'HOF'
      ? r.y - aussen
      : seite === 'STRASSE'
        ? unten(r)
        : seite === 'LINKS'
          ? r.x - aussen
          : rechts(r);
  const eins = (pos: number, breite: number): Fenster => ({
    ...oeffnung({ lage: laengs ? 'W' : 'S', ab: quer, dicke: aussen }, Math.round(pos), breite),
    raum: r.id,
    seite,
    art: 'FENSTER',
  });
  if (r.art === 'BAD' || r.art === 'ABSTELL') {
    const b = Math.min(75, licht - 40);
    return b < 40 ? [] : [eins(ab + (licht - b) / 2, b)];
  }
  const [von, bis] = FENSTER_B[klasse];
  const breite = Math.min(w.ganz(von, bis), licht - 50);
  if (breite < 60) return [];
  const zweiAb = klasse === 'ALTBAU' ? 370 : 520;
  if (licht >= zweiAb) {
    const b = Math.min(breite, Math.floor((licht - 150) / 2));
    const rand = Math.floor((licht - 2 * b) / 4);
    return [eins(ab + rand, b), eins(ab + licht - rand - b, b)];
  }
  return [eins(ab + (licht - breite) / 2, breite)];
}

/** Balkon vor einem Raum; das nächste Fenster dieser Seite wird zur Balkontür. */
export function setzeBalkon(
  bau: Rohbau,
  r: Raum,
  seite: 'HOF' | 'STRASSE',
  klasse: Baujahrklasse,
  tief: number,
  w: Wurf,
): void {
  const aussen = AUSSENWAND[klasse];
  const breite = Math.min(r.b - 10, w.ganz(240, 420));
  const x = Math.round(w.trifft(5_000) ? r.x + 5 : rechts(r) - 5 - breite);
  const y = seite === 'HOF' ? r.y - aussen - tief : unten(r) + aussen;
  const b: Balkon = { x, y, b: breite, t: tief, raum: r.id, seite };
  const kandidat = bau.fenster.find(
    (f) => f.raum === r.id && f.seite === seite && f.x + 20 >= b.x && f.x + f.b - 20 <= rechts(b),
  );
  if (kandidat) {
    kandidat.art = 'BALKONTUER';
    bau.balkon = b;
    return;
  }
  // Fenster und Balkon mittig übereinander schieben.
  const f = bau.fenster.find((q) => q.raum === r.id && q.seite === seite);
  if (!f) return;
  f.art = 'BALKONTUER';
  const mitte = f.x + f.b / 2;
  const bx = Math.max(r.x + 5, Math.min(rechts(r) - 5 - breite, Math.round(mitte - breite / 2)));
  bau.balkon = { ...b, x: bx };
}

/** Wohnungstür in der Wand zwischen Treppenhaus und Flur. */
export function wohnungstuer(treppe: Rechteck, flur: Raum): Tuer | null {
  for (const teil of teile(flur)) {
    const wand = gemeinsameWand(treppe, teil);
    if (!wand || wand.bis - wand.von < EINGANG_B + 4) continue;
    const pos = Math.floor((wand.von + wand.bis - EINGANG_B) / 2);
    return {
      ...oeffnung(wand, pos, EINGANG_B),
      von: 'TREPPENHAUS',
      nach: flur.id,
      art: 'TUER',
      band: 'ANFANG',
      auf: wand.richtung,
    };
  }
  return null;
}

/**
 * Verbindet alle Räume: erst vom Flur aus, dann über einen Nachbarn (gefangenes Zimmer). Ein Bad oder eine Kammer ist nie
 * Durchgang. Gibt false zurück, wenn ein Raum unerreichbar bleibt.
 */
export function verbinde(bau: Rohbau, flurId: string, w: Wurf): boolean {
  const flur = bau.raeume.find((r) => r.id === flurId) as Raum;
  const erreicht = new Set([flurId, ...bau.tueren.map((t) => t.nach)]);
  const offen = () => bau.raeume.filter((r) => !erreicht.has(r.id));
  for (const r of offen()) {
    const t = tuerZwischen(flur, r, w, { belegt: bau.tueren });
    if (!t) continue;
    bau.tueren.push(t);
    erreicht.add(r.id);
  }
  for (let runde = 0; runde < 3 && offen().length > 0; runde++)
    for (const r of offen()) {
      const nachbarn = bau.raeume
        .filter((n) => erreicht.has(n.id) && n.id !== flurId && n.art !== 'BAD' && n.art !== 'ABSTELL')
        .sort((a, b) => rang(a.art) - rang(b.art));
      for (const n of nachbarn) {
        const doppel = ZIMMER_ARTEN.includes(r.art) && ZIMMER_ARTEN.includes(n.art) && w.trifft(5_000);
        const t = tuerZwischen(n, r, w, {
          belegt: bau.tueren,
          nahe: flur,
          ...(doppel ? { art: 'DOPPEL' as const, breite: 150, mitte: true } : {}),
        });
        if (!t) continue;
        bau.tueren.push(t);
        erreicht.add(r.id);
        break;
      }
    }
  return offen().length === 0;
}

function rang(a: RaumArt): number {
  return a === 'WOHNEN' || a === 'WOHNKUECHE' ? 0 : a === 'KUECHE' ? 1 : 2;
}

/** Passt eine Tür vom Flur in den Raum? */
export function amFlur(flur: Rechteck, r: Rechteck): boolean {
  const wand = gemeinsameWand(flur, r);
  return wand !== null && wand.bis - wand.von >= TUER_PLATZ;
}

/** Keine zwei Räume überlappen, alle haben positive Maße. */
export function sauber(raeume: readonly Raum[]): boolean {
  for (let i = 0; i < raeume.length; i++) {
    const a = raeume[i] as Raum;
    if (a.b <= 0 || a.t <= 0) return false;
    for (let j = i + 1; j < raeume.length; j++) {
      const b = raeume[j] as Raum;
      for (const p of teile(a)) for (const q of teile(b)) if (ueberlappt(p, q)) return false;
    }
  }
  return true;
}
