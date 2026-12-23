/** Reihenhaus (Bremer Haus) mit Anbau und Gründerzeit mit Seitenflügel: L-förmige Umrisse. */
import {
  type Auftrag,
  type Rohbau,
  raum,
  sauber,
  setzeBalkon,
  setzeFenster,
  verbinde,
  wohnungstuer,
} from './bau.ts';
import { raumFlaeche, rechts, tuerZwischen, unten, type Wurf } from './geometrie.ts';
import { AUSSENWAND, TRENNWAND, WAND } from './masse.ts';
import type { Raum, Rechteck } from './typen.ts';

/** Sucht den Maßstab, bei dem die Räume zusammen die Wohnfläche ergeben. Null außerhalb des erlaubten Bereichs. */
function skaliere(
  zielCm2: number,
  lege: (s: number) => Raum[],
  min: number,
  max: number,
): { raeume: Raum[]; s: number } | null {
  const netto = (l: Raum[]) => l.reduce((n, r) => n + raumFlaeche(r), 0);
  if (netto(lege(min)) > zielCm2 || netto(lege(max)) < zielCm2) return null;
  let u = min;
  let o = max;
  for (let i = 0; i < 24; i++) {
    const m = (u + o) / 2;
    if (netto(lege(m)) < zielCm2) u = m;
    else o = m;
  }
  return { raeume: lege(o), s: o };
}

/**
 * Etage im Reihenhaus: vorn das Straßenzimmer, dahinter das Gartenzimmer, seitlich der Flur, hinten der schmale Anbau mit Küche
 * und Bad. Ab drei Zimmern liegt über dem Hauseingang ein halbes Zimmer.
 */
export function baueReihenhaus(a: Auftrag, w: Wurf): Rohbau | null {
  if (a.zimmer < 2 || a.zimmer > 3) return null;
  const aw = AUSSENWAND[a.klasse];
  const v = {
    zimmerB: w.ganz(370, 440),
    flurB: w.ganz(108, 125),
    vornT: w.ganz(420, 500),
    hintenT: w.ganz(370, 450),
    anbauB: w.ganz(235, 285),
    badT: w.ganz(190, 230),
    kuecheT: w.ganz(300, 400),
    halbB: w.ganz(195, 230),
  };
  const drei = a.zimmer === 3;
  const badVorn = w.trifft(5_500);
  const flurTief = drei && w.trifft(6_000);

  const lege = (s: number): Raum[] => {
    const m = (x: number) => Math.round(x * s);
    const zb = m(v.zimmerB);
    const fb = v.flurB;
    const breite = zb + WAND + fb;
    const ab = Math.min(v.anbauB, breite - 150);
    const badT = v.badT;
    const kT = m(v.kuecheT);
    const anbauT = badT + WAND + kT;
    const yM = anbauT + aw;
    const hT = m(v.hintenT);
    const vT = m(v.vornT);
    const yV = yM + hT + WAND;
    const xF = zb + WAND;
    const raeume: Raum[] = [];
    const flur = raum('flur', 'FLUR', xF, yM - aw, fb, hT + aw);
    const dazu: Rechteck[] = [];
    raeume.push(raum('schlafen', 'SCHLAFEN', 0, yM, zb, hT));
    if (drei) {
      const hb = v.halbB;
      // Läuft der Flur bis nach vorn, hat das Straßenzimmer eine eigene Tür; sonst führt der Weg durch das Gartenzimmer.
      const vor = flurTief ? 105 : 0;
      if (vor > 0) dazu.push({ x: breite - hb, y: yV - WAND, b: hb, t: WAND + vor });
      const ab1 = vor > 0 ? vor + WAND : 0;
      raeume.push(raum('wohnen', 'WOHNEN', 0, yV, breite - hb - WAND, vT));
      raeume.push(raum('zimmer1', 'ZIMMER', breite - hb, yV + ab1, hb, vT - ab1));
    } else {
      raeume.push(raum('wohnen', 'WOHNEN', 0, yV, breite, vT));
    }
    const xA = breite - ab;
    if (badVorn) {
      // Bad neben dem weiterlaufenden Gang, die Küche liegt am Ende.
      const gang = 96;
      raeume.push(raum('kueche', 'KUECHE', xA, 0, ab, kT));
      raeume.push(raum('bad', 'BAD', xA, kT + WAND, ab - gang - WAND, badT - WAND));
      dazu.push({ x: breite - gang, y: kT + WAND, b: gang, t: badT + 1 });
    } else {
      // Küche als Durchgang, das Bad liegt gefangen dahinter.
      raeume.push(raum('bad', 'BAD', xA, 0, ab, badT));
      raeume.push(raum('kueche', 'KUECHE', xA, badT + WAND, ab, kT - WAND));
    }
    if (dazu.length > 0) flur.dazu = dazu;
    raeume.unshift(flur);
    return raeume;
  };
  const fertig = skaliere(a.flaecheM2x100 * 100, lege, 0.8, 1.35);
  if (!fertig || !sauber(fertig.raeume)) return null;
  const { raeume } = fertig;
  const von = (id: string) => raeume.find((r) => r.id === id) as Raum;
  const flur = von('flur');
  const schlafen = von('schlafen');
  const wohnen = von('wohnen');
  const breite = rechts(flur);
  const tiefe = unten(wohnen);
  const xA = von('kueche').x;
  const yM = schlafen.y;
  const bau: Rohbau = {
    haustyp: 'REIHENHAUS',
    umriss: [
      [xA - aw, -aw],
      [breite + TRENNWAND, -aw],
      [breite + TRENNWAND, tiefe + aw],
      [-TRENNWAND, tiefe + aw],
      [-TRENNWAND, yM - aw],
      [xA - aw, yM - aw],
    ],
    raeume,
    tueren: [],
    fenster: [],
    treppenhaus: { x: breite + TRENNWAND, y: yM, b: 200, t: schlafen.t },
  };
  const eingang = wohnungstuer(bau.treppenhaus, flur);
  if (!eingang) return null;
  bau.tueren.push(eingang);
  // Zwischen Garten- und Straßenzimmer sitzt fast immer eine Flügeltür.
  if (w.trifft(7_500)) {
    const t = tuerZwischen(schlafen, wohnen, w, { art: 'DOPPEL', breite: 160, mitte: true });
    const kopie: Rohbau = { ...bau, tueren: [...bau.tueren] };
    if (!verbinde(kopie, 'flur', w)) return null;
    bau.tueren = kopie.tueren;
    const schon = bau.tueren.some(
      (x) => [x.von, x.nach].includes('wohnen') && [x.von, x.nach].includes('schlafen'),
    );
    if (t && !schon) bau.tueren.push(t);
  } else if (!verbinde(bau, 'flur', w)) return null;

  bau.fenster.push(...setzeFenster(wohnen, 'STRASSE', a.klasse, w));
  const halb = raeume.find((r) => r.id === 'zimmer1');
  if (halb) bau.fenster.push(...setzeFenster(halb, 'STRASSE', a.klasse, w));
  // Das Gartenzimmer hat nur neben dem Anbau Platz für ein Fenster.
  const frei: Raum = { ...schlafen, b: Math.min(schlafen.b, xA - aw - 10) };
  if (frei.b >= 120) bau.fenster.push(...setzeFenster(frei, 'HOF', a.klasse, w));
  const kueche = von('kueche');
  const bad = von('bad');
  if (kueche.y === 0) {
    bau.fenster.push(...setzeFenster(kueche, 'HOF', a.klasse, w));
    bau.fenster.push(...setzeFenster(bad, 'LINKS', a.klasse, w));
    if (w.trifft(3_000)) setzeBalkon(bau, kueche, 'HOF', a.klasse, w.ganz(110, 170), w);
  } else {
    bau.fenster.push(...setzeFenster(bad, 'HOF', a.klasse, w));
    bau.fenster.push(...setzeFenster(kueche, 'LINKS', a.klasse, w));
  }
  return bau;
}

/**
 * Gründerzeit mit Seitenflügel: zwei oder drei Zimmer zur Straße, dahinter Diele und Berliner Zimmer mit einem Hoffenster in der
 * Ecke, im Flügel ein langer Gang mit Bad, Küche und Zimmer.
 */
export function baueFluegel(a: Auftrag, w: Wurf): Rohbau | null {
  if (a.zimmer < 3) return null;
  const aw = AUSSENWAND[a.klasse];
  const vorn = a.zimmer - 2; // ohne Berliner Zimmer und Zimmer im Flügel
  const v = {
    vornT: w.ganz(470, 560),
    mitteT: w.ganz(330, 400),
    fluegelB: w.ganz(400, 470),
    gangB: w.ganz(105, 120),
    badT: w.ganz(190, 240),
    kuecheT: w.ganz(260, 340),
    hintenT: w.ganz(330, 430),
    vornB: Array.from({ length: vorn }, (_, i) => (i === 0 ? w.ganz(430, 530) : w.ganz(290, 390))),
    berlinerPlus: w.ganz(150, 210),
  };
  const lege = (s: number): Raum[] => {
    const m = (x: number) => Math.round(x * s);
    const vornB = v.vornB.map(m);
    const breite = Math.max(
      vornB.reduce((n, x) => n + x, 0) + (vorn - 1) * WAND,
      m(v.fluegelB) + v.berlinerPlus + WAND + 180,
    );
    vornB[0] = breite - vornB.slice(1).reduce((n, x) => n + x + WAND, 0);
    const wB = m(v.fluegelB);
    const badT = v.badT;
    const kT = m(v.kuecheT);
    const hT = m(v.hintenT);
    const fluegelT = hT + WAND + kT + WAND + badT;
    const yM = fluegelT + WAND;
    const mT = m(v.mitteT);
    const yV = yM + mT + WAND;
    const berlinerB = wB + v.berlinerPlus;
    const xg = v.gangB + WAND;
    const raeume: Raum[] = [
      raum('flur', 'FLUR', berlinerB + WAND, yM, breite - berlinerB - WAND, mT),
      raum('berliner', 'ZIMMER', 0, yM, berlinerB, mT),
      raum('gang', 'FLUR', 0, hT + WAND, v.gangB, fluegelT - hT - WAND),
      raum('bad', 'BAD', xg, hT + WAND + kT + WAND, wB - xg, badT),
      raum('kueche', 'KUECHE', xg, hT + WAND, wB - xg, kT),
      raum('schlafen', 'SCHLAFEN', 0, 0, wB, hT),
    ];
    let x = 0;
    vornB.forEach((b, i) => {
      raeume.push(
        raum(i === 0 ? 'wohnen' : `zimmer${i}`, i === 0 ? 'WOHNEN' : 'ZIMMER', x, yV, b, m(v.vornT)),
      );
      x += b + WAND;
    });
    return raeume;
  };
  const fertig = skaliere(a.flaecheM2x100 * 100, lege, 0.82, 1.3);
  if (!fertig || !sauber(fertig.raeume)) return null;
  const { raeume } = fertig;
  const von = (id: string) => raeume.find((r) => r.id === id) as Raum;
  const flur = von('flur');
  const berliner = von('berliner');
  const schlafen = von('schlafen');
  const breite = rechts(flur);
  const wB = schlafen.b;
  const tiefe = unten(von('wohnen'));
  const bau: Rohbau = {
    haustyp: 'FLUEGEL',
    umriss: [
      [-TRENNWAND, -aw],
      [wB + aw, -aw],
      [wB + aw, berliner.y - aw],
      [breite + TRENNWAND, berliner.y - aw],
      [breite + TRENNWAND, tiefe + aw],
      [-TRENNWAND, tiefe + aw],
    ],
    raeume,
    tueren: [],
    fenster: [],
    treppenhaus: { x: breite + TRENNWAND, y: flur.y, b: 240, t: flur.t },
  };
  const eingang = wohnungstuer(bau.treppenhaus, flur);
  if (!eingang) return null;
  bau.tueren.push(eingang);
  const zumBerliner = tuerZwischen(flur, berliner, w);
  const zumGang = tuerZwischen(berliner, von('gang'), w);
  if (!zumBerliner || !zumGang) return null;
  bau.tueren.push(zumBerliner, zumGang);
  for (const id of ['bad', 'kueche', 'schlafen']) {
    const t = tuerZwischen(von('gang'), von(id), w, { belegt: bau.tueren });
    if (!t) return null;
    bau.tueren.push(t);
  }
  if (!verbinde(bau, 'flur', w)) return null;
  // Flügeltüren zwischen den Straßenzimmern.
  const zimmer1 = raeume.find((r) => r.id === 'zimmer1');
  if (zimmer1 && w.trifft(7_000)) {
    const schon = bau.tueren.some(
      (t) => [t.von, t.nach].includes('wohnen') && [t.von, t.nach].includes('zimmer1'),
    );
    const t = tuerZwischen(von('wohnen'), zimmer1, w, { art: 'DOPPEL', breite: 160, mitte: true });
    if (t && !schon) bau.tueren.push(t);
  }
  for (const r of raeume) {
    if (unten(r) === tiefe) bau.fenster.push(...setzeFenster(r, 'STRASSE', a.klasse, w));
    if (r.id === 'bad' || r.id === 'kueche') bau.fenster.push(...setzeFenster(r, 'RECHTS', a.klasse, w));
  }
  bau.fenster.push(...setzeFenster(schlafen, 'RECHTS', a.klasse, w));
  if (w.trifft(4_000)) bau.fenster.push(...setzeFenster(schlafen, 'HOF', a.klasse, w));
  // Berliner Zimmer: ein Fenster in der Ecke zum Hof.
  const ecke: Rechteck = {
    x: wB + aw + 10,
    y: berliner.y,
    b: rechts(berliner) - wB - aw - 10,
    t: berliner.t,
  };
  bau.fenster.push(...setzeFenster({ ...berliner, ...ecke }, 'HOF', a.klasse, w));
  bau.fenster.push(...setzeFenster(flur, 'HOF', a.klasse, w).slice(0, 1));
  if (w.trifft(4_500)) {
    const kueche = von('kueche');
    void kueche;
    if (bau.fenster.some((f) => f.raum === 'schlafen' && f.seite === 'HOF'))
      setzeBalkon(bau, schlafen, 'HOF', a.klasse, w.ganz(110, 150), w);
  }
  return bau;
}
