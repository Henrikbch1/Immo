/**
 * Erzeugt den Grundriss einer Wohnung (ADR 0014): je Haustyp eine Vorlage mit gewürfelten Maßen und Raumfolgen. Aus mehreren
 * gültigen Varianten wählt ein Wurf eine aus, damit gute und schlechte Schnitte vorkommen wie im Leben.
 *
 * Eingaben sind nur öffentliche Angaben (Fläche und Baujahr laut Exposé). Der Grundriss verrät also nichts, was du erst durch
 * Prüfen erfährst (INV-09), und ändert keinen anderen Zufallsstrom.
 */
import { baujahrklasse, bewertungParameter } from '../bewertung/parameter.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Auftrag, Rohbau } from './bau.ts';
import { raumFlaeche, type Wurf, wurf } from './geometrie.ts';
import { MAX_FLAECHE, MIN_BREITE } from './masse.ts';
import { moebliere } from './moebel.ts';
import { bewerteSchnitt } from './schnitt.ts';
import type { Grundriss, Haustyp, Moebel, Raum, Rechteck, Richtung, Seite, Tuer } from './typen.ts';
import { baueFluegel, baueReihenhaus } from './typHaus.ts';
import { baueEinseitigKlein, baueZeile } from './typZeile.ts';

export interface GrundrissAuftrag {
  flaecheM2x100: number;
  baujahr: number;
  /** In Bremen stehen viele schmale Reihenhäuser. */
  bremen?: boolean;
}

/** Liefert je Schlüssel einen eigenen Strom, zum Beispiel `strom(seed, 'GRUNDRISS', angebotId, …)`. */
export type GrundrissZufall = (...schluessel: (string | number)[]) => Zufall;

/** Zimmerzahl zur Fläche; Altbauzimmer sind größer. */
export function zimmerzahl(flaecheM2: number, altbau: boolean, w: Wurf): number {
  const f = altbau ? flaecheM2 * 0.9 : flaecheM2;
  const u = w.ganz(0, 99);
  if (f < 36) return 1;
  if (f < 46) return u < 45 ? 1 : 2;
  if (f < 60) return u < 82 ? 2 : 3;
  if (f < 74) return u < 32 ? 2 : u < 95 ? 3 : 4;
  if (f < 92) return u < 58 ? 3 : 4;
  if (f < 115) return u < 22 ? 3 : u < 85 ? 4 : 5;
  return u < 45 ? 4 : 5;
}

function haustypen(a: Auftrag, bremen: boolean, w: Wurf): Haustyp[] {
  const m2 = a.flaecheM2x100 / 100;
  const u = w.ganz(0, 99);
  const erst: Haustyp[] = [];
  if (a.zimmer === 1) erst.push('EINSEITIG');
  else if (a.klasse === 'ALTBAU') {
    if (m2 >= 92 && a.zimmer >= 4 && u < 60) erst.push('FLUEGEL');
    else if (m2 >= 48 && m2 <= 92 && a.zimmer <= 3 && u < (bremen ? 70 : 20)) erst.push('REIHENHAUS');
  } else if (u < (a.klasse === 'NACHKRIEG' ? 22 : 42) && m2 < 95) erst.push('EINSEITIG');
  const alt: Haustyp[] = a.klasse === 'ALTBAU' ? ['REIHENHAUS', 'FLUEGEL'] : [];
  return [...new Set<Haustyp>([...erst, 'ZEILE', 'EINSEITIG', ...alt])];
}

function baue(typ: Haustyp, a: Auftrag, w: Wurf): Rohbau | null {
  switch (typ) {
    case 'ZEILE':
      return a.zimmer === 1 && !a.haus ? null : baueZeile(a, w);
    case 'EINSEITIG':
      return a.zimmer <= 2 ? baueEinseitigKlein(a, w) : baueZeile(a, w, true);
    case 'REIHENHAUS':
      return baueReihenhaus(a, w);
    case 'FLUEGEL':
      return baueFluegel(a, w);
  }
}

/** Harte Grenzen: Jeder Raum ist nutzbar breit, jedes Zimmer hat ein Fenster. `milde` lockert sie für schwierige Flächen. */
function gueltig(bau: Rohbau, milde: number): boolean {
  for (const r of bau.raeume) {
    const kurz = Math.min(r.b, r.t);
    if (kurz < MIN_BREITE[r.art] - milde * 25) return false;
    if (r.art === 'FLUR') continue;
    const hoechstens = MAX_FLAECHE[r.art];
    if (hoechstens !== undefined && raumFlaeche(r) > (hoechstens + milde * 2) * 10_000) return false;
    const lang = Math.max(r.b, r.t);
    if (lang > kurz * (r.art === 'KUECHE' || r.art === 'BAD' ? 2.9 : 2.7) + milde * 60) return false;
    const zimmer = r.art === 'WOHNEN' || r.art === 'SCHLAFEN' || r.art === 'ZIMMER' || r.art === 'WOHNKUECHE';
    if (zimmer && !bau.fenster.some((f) => f.raum === r.id)) return false;
  }
  return true;
}

function balkonAnteil(bau: Rohbau): number {
  return bau.balkon ? (bau.balkon.b * bau.balkon.t * pw('grundriss.balkon.anteil')) / 1_000_000 : 0;
}

/** Spiegelt links und rechts, damit nicht jedes Treppenhaus rechts liegt. */
export function spiegle(bau: Eingerichtet): Eingerichtet {
  const re = <T extends Rechteck>(r: T): T => ({ ...r, x: -r.x - r.b });
  const seite = (s: Seite): Seite => (s === 'LINKS' ? 'RECHTS' : s === 'RECHTS' ? 'LINKS' : s);
  const tuer = (t: Tuer): Tuer =>
    t.lage === 'W'
      ? { ...re(t), band: t.band === 'ANFANG' ? 'ENDE' : 'ANFANG' }
      : { ...re(t), auf: t.auf === 1 ? -1 : 1 };
  return {
    ...bau,
    umriss: bau.umriss.map(([x, y]): [number, number] => [-x, y]).reverse(),
    raeume: bau.raeume.map((r): Raum => ({ ...re(r), ...(r.dazu ? { dazu: r.dazu.map(re) } : {}) })),
    tueren: bau.tueren.map(tuer),
    fenster: bau.fenster.map((f) => ({ ...re(f), seite: seite(f.seite) })),
    ...(bau.balkon ? { balkon: { ...re(bau.balkon), seite: seite(bau.balkon.seite) } } : {}),
    treppenhaus: re(bau.treppenhaus),
    moebel: bau.moebel.map(spiegleMoebel),
  };
}

function stockwerke(typ: Haustyp, a: Auftrag, w: Wurf): { etage: number; geschosse: number } {
  const [von, bis] =
    typ === 'REIHENHAUS'
      ? [3, 3]
      : typ === 'FLUEGEL'
        ? [4, 5]
        : a.klasse === 'ALTBAU'
          ? [3, 5]
          : a.klasse === 'NACHKRIEG'
            ? typ === 'EINSEITIG'
              ? [5, 9]
              : [3, 5]
            : [3, 6];
  const geschosse = w.ganz(von, bis);
  return { geschosse, etage: w.ganz(0, geschosse - 1) };
}

export type Eingerichtet = Rohbau & { moebel: Moebel[] };

/** Zeichnet die Varianten eines Haustyps und nimmt eine der gültigen, je nach `auswahl` (0 bis 9 999) eine bessere oder schlechtere. */
export function waehle(
  typ: Haustyp,
  a: Auftrag,
  milde: number,
  strasse: Richtung,
  auswahl: number,
  zufall: GrundrissZufall,
): Eingerichtet | null {
  const treffer: { bau: Eingerichtet; punkte: number }[] = [];
  for (let k = 0; k < pw('grundriss.varianten'); k++) {
    const roh = mitBalkonflaeche(typ, a, () => wurf(zufall(typ, a.zimmer, milde, k)));
    if (!roh || !gueltig(roh, milde)) continue;
    const bau = { ...roh, moebel: moebliere(roh) };
    const { punkte } = bewerteSchnitt({ ...bau, zimmer: a.zimmer, strasse, etage: 0, geschosse: 1 });
    treffer.push({ bau, punkte });
  }
  treffer.sort((x, y) => x.punkte - y.punkte);
  return treffer[Math.floor((auswahl * treffer.length) / 10_000)]?.bau ?? null;
}

/** Grundriss zu einer Wohnung. Gleiche Eingaben ergeben immer dieselbe Zeichnung. */
export function erzeugeGrundriss(g: GrundrissAuftrag, zufall: GrundrissZufall): Grundriss {
  const klasse = baujahrklasse(g.baujahr, bewertungParameter());
  const kopf = wurf(zufall('kopf'));
  const zimmer = zimmerzahl(g.flaecheM2x100 / 100, klasse === 'ALTBAU', kopf);
  const strasse = kopf.ganz(0, 7) as Richtung;
  const auswahl = kopf.ganz(0, 9_999);
  const gespiegelt = kopf.trifft(5_000);

  for (let milde = 0; milde <= 6; milde++) {
    // Passt gar nichts, sinkt auch die Zimmerzahl, statt eine unmögliche Wohnung zu zeichnen.
    const n = Math.max(1, zimmer - Math.floor(milde / 2));
    const a: Auftrag = { flaecheM2x100: g.flaecheM2x100, baujahr: g.baujahr, klasse, zimmer: n };
    for (const typ of haustypen(a, g.bremen ?? false, wurf(zufall('haustyp')))) {
      const t = waehle(typ, a, milde, strasse, auswahl, zufall);
      if (!t) continue;
      return { ...(gespiegelt ? spiegle(t) : t), zimmer: n, strasse, ...stockwerke(typ, a, kopf) };
    }
  }
  throw new RangeError(`Kein Grundriss für ${g.flaecheM2x100} / ${g.baujahr}`);
}

function spiegleMoebel(m: Moebel): Moebel {
  return {
    ...m,
    x: -m.x - m.b,
    wand: m.wand === 'LINKS' ? 'RECHTS' : m.wand === 'RECHTS' ? 'LINKS' : m.wand,
  };
}

/** Der Balkon zählt zu einem Viertel mit (§ 4 WoFlV): Innenräume so bemessen, dass beides zusammen die Wohnfläche ergibt. */
function mitBalkonflaeche(typ: Haustyp, a: Auftrag, neuerWurf: () => Wurf): Rohbau | null {
  let bau = baue(typ, a, neuerWurf());
  for (let i = 0; i < 2 && bau?.balkon; i++) {
    const innen = { ...a, flaecheM2x100: Math.round(a.flaecheM2x100 - balkonAnteil(bau)) };
    bau = baue(typ, innen, neuerWurf());
  }
  return bau;
}
