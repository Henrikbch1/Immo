/**
 * Wo die Stellen des Rundgangs im Grundriss liegen (ZR T7). Reine Geometrie aus dem Plan: Gespeichert wird nie eine Koordinate, ein
 * neuer Generator verschiebt höchstens die Marke. Ob an einer Stelle etwas auffällt, weiß diese Datei nicht.
 */
import type { Angebot } from '../angebote/typen.ts';
import type { Stelle } from '../rundgang/typen.ts';
import { flaeche, raumFlaeche, rechts, teile, unten } from './geometrie.ts';
import { zimmerVon } from './schnitt.ts';
import type { Fenster, Grundriss, Raum, RaumArt, Rechteck } from './typen.ts';

export interface StellenPunkt {
  /** Raum-Id oder `TREPPENHAUS`. */
  raum: string;
  x: number;
  y: number;
}

type Punkt = [number, number];

/** Abstand zweier Marken in cm: Darunter wären sie auf dem Handy nicht mehr zu trennen. */
const MINDESTENS = 60;
/** Ab diesem Abstand ist es gleich, wie weit Marken auseinanderliegen. */
const GENUG = 170;
const RASTER = 15;

const mitte = (r: Rechteck): Punkt => [r.x + r.b / 2, r.y + r.t / 2];
const abstand = (a: Punkt, b: Punkt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Punkte im Raum mit etwas Luft zur Wand; in schmalen Räumen die Mittellinie. */
function punkte(raum: Raum): Punkt[] {
  return teile(raum).flatMap((r) => {
    const luftX = Math.min(35, r.b / 2);
    const luftY = Math.min(35, r.t / 2);
    const liste: Punkt[] = [];
    for (let x = r.x + luftX; x <= rechts(r) - luftX + 0.1; x += RASTER)
      for (let y = r.y + luftY; y <= unten(r) - luftY + 0.1; y += RASTER) liste.push([x, y]);
    return liste;
  });
}

function groesster(raeume: readonly Raum[]): Raum | undefined {
  return raeume.reduce<Raum | undefined>(
    (a, b) => (a && raumFlaeche(a) >= raumFlaeche(b) ? a : b),
    undefined,
  );
}

/** Der Ecke am nächsten, an der die Fensterwand auf eine Seitenwand trifft: dort kühlt die Wand am stärksten aus. */
function aussenecke(raum: Raum, fenster: readonly Fenster[]): Punkt {
  const f = fenster.find((x) => x.raum === raum.id);
  const [mx, my] = f ? mitte(f) : mitte(raum);
  const ecken: Punkt[] = [
    [raum.x, raum.y],
    [rechts(raum), raum.y],
    [raum.x, unten(raum)],
    [rechts(raum), unten(raum)],
  ];
  if (!f) return ecken[0] as Punkt;
  const anWand = ecken.filter(([x, y]) =>
    f.lage === 'W' ? Math.abs(y - my) < raum.t / 2 : Math.abs(x - mx) < raum.b / 2,
  );
  return (anWand.length > 0 ? anWand : ecken).reduce((a, b) =>
    abstand(b, [mx, my]) > abstand(a, [mx, my]) ? b : a,
  );
}

/** Lage aller Stellen, die im Grundriss liegen. Umgebung, Dach, Fassade und Keller haben hier keinen Platz. */
export function stellenImPlan(
  g: Grundriss,
  objektart: Angebot['objektart'],
): Partial<Record<Stelle, StellenPunkt>> {
  const von = (...arten: RaumArt[]) => groesster(g.raeume.filter((r) => arten.includes(r.art)));
  const zimmer = zimmerVon(g);
  const wohnraum = von('WOHNEN', 'WOHNKUECHE') ?? groesster(zimmer) ?? (g.raeume[0] as Raum);
  const eingang = g.tueren.find((t) => t.von === 'TREPPENHAUS' || t.nach === 'TREPPENHAUS');
  const diele =
    g.raeume.find((r) => eingang && (r.id === eingang.nach || r.id === eingang.von)) ??
    von('FLUR') ??
    wohnraum;
  const flur = von('FLUR') ?? diele;
  const kueche = von('KUECHE') ?? von('WOHNKUECHE') ?? wohnraum;
  const bad = von('BAD') ?? wohnraum;
  const schlafen = von('SCHLAFEN') ?? von('ZIMMER') ?? wohnraum;
  const nachGroesse = [...zimmer].sort((a, b) => raumFlaeche(b) - raumFlaeche(a));
  const zweiter = nachGroesse[1] ?? nachGroesse[0] ?? wohnraum;
  const fenster = g.fenster
    .filter((f) => f.raum === wohnraum.id)
    .reduce<Fenster | undefined>((a, b) => (a && flaeche(a) >= flaeche(b) ? a : b), undefined);
  const zeile = g.moebel.find((m) => m.art === 'KUECHENZEILE');
  const therme = raumFlaeche(bad) > raumFlaeche(kueche) ? bad : kueche;
  const tuer = eingang ? mitte(eingang) : mitte(diele);
  const [wx, wy] = mitte(wohnraum);

  // Von eng nach frei: Wer nur einen Platz hat, kommt zuerst.
  const wunsch: [Stelle, Raum, Punkt][] = [
    ['SICHERUNGSKASTEN', diele, tuer],
    ['BAD', bad, mitte(bad)],
    ['FENSTER', wohnraum, fenster ? mitte(fenster) : [wx, wy]],
    ['AUSSENECKE', schlafen, aussenecke(schlafen, g.fenster)],
    ['KUECHE', kueche, zeile ? mitte(zeile) : mitte(kueche)],
    ...(objektart === 'ETW' ? ([['HEIZUNG', therme, [therme.x, therme.y]]] as [Stelle, Raum, Punkt][]) : []),
    ['FLAECHE', flur, mitte(flur)],
    ['WAENDE', wohnraum, [wohnraum.x, wy]],
    ['BODEN', zweiter, mitte(zweiter)],
  ];

  const [tx, ty] = mitte(g.treppenhaus);
  const liegt: Partial<Record<Stelle, StellenPunkt>> = {
    TREPPENHAUS: { raum: 'TREPPENHAUS', x: Math.round(tx), y: Math.round(ty) },
  };
  for (const [stelle, raum, ziel] of wunsch) {
    let beste: { p: Punkt; last: number } | null = null;
    for (const p of punkte(raum)) {
      const eng = Math.min(...Object.values(liegt).map((q) => abstand(p, [q.x, q.y])));
      const last =
        abstand(p, ziel) + Math.max(0, GENUG - eng) * 2 + (eng < MINDESTENS ? 100_000 - eng * 100 : 0);
      if (!beste || last < beste.last) beste = { p, last };
    }
    const [x, y] = beste?.p ?? mitte(raum);
    liegt[stelle] = { raum: raum.id, x: Math.round(x), y: Math.round(y) };
  }
  return liegt;
}
