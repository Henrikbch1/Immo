/**
 * Zeile: Zweispänner mit Fenstern zur Straße und zum Hof, dazwischen der Flur. `einseitig` ab drei Zimmern: dieselbe Ordnung,
 * aber hinten liegen Diele, Bad, Kammer und Küche ohne Fenster (Mehrspänner).
 */
import {
  type Auftrag,
  amFlur,
  legeZeile,
  type Rohbau,
  rahmen,
  raum,
  sauber,
  setzeBalkon,
  setzeFenster,
  teileZeile,
  verbinde,
  wohnungstuer,
} from './bau.ts';
import { raumFlaeche, unten, type Wurf } from './geometrie.ts';
import { AUSSENWAND, MAX_BREITE, TIEFE, TRENNWAND, WAND, ZIEL } from './masse.ts';
import type { Raum, RaumArt, Rechteck } from './typen.ts';

interface Platz {
  id: string;
  art: RaumArt;
}

/** Raumprogramm zu Zimmerzahl und Baujahr. */
export function programm(a: Auftrag, w: Wurf): { zimmer: Platz[]; nass: Platz[] } {
  const offen = a.klasse === 'JUNG' ? 6_500 : a.klasse === 'MODERN' ? 2_500 : 0;
  const wohnkueche = a.zimmer >= 2 && w.trifft(offen);
  const zimmer: Platz[] = [{ id: 'wohnen', art: wohnkueche ? 'WOHNKUECHE' : 'WOHNEN' }];
  if (a.zimmer >= 2) zimmer.push({ id: 'schlafen', art: 'SCHLAFEN' });
  for (let i = 3; i <= a.zimmer; i++) zimmer.push({ id: `zimmer${i - 2}`, art: 'ZIMMER' });
  const nass: Platz[] = [{ id: 'bad', art: 'BAD' }];
  if (!wohnkueche) nass.push({ id: 'kueche', art: 'KUECHE' });
  return { zimmer, nass };
}

function mische<T>(liste: readonly T[], w: Wurf): T[] {
  const x = [...liste];
  for (let i = x.length - 1; i > 0; i--) {
    const j = w.ganz(0, i);
    [x[i], x[j]] = [x[j] as T, x[i] as T];
  }
  return x;
}

/** Verteilt die Räume auf zwei Zeilen, so dass beide etwa gleich breit werden. */
function verteile(plaetze: readonly Platz[], tH: number, tS: number, w: Wurf): [Platz[], Platz[]] {
  let beste: [Platz[], Platz[]] | null = null;
  let abweichung = Number.POSITIVE_INFINITY;
  for (let versuch = 0; versuch < 10; versuch++) {
    const liste = mische(plaetze, w);
    const k = w.ganz(1, liste.length - 1);
    const oben = liste.slice(0, k);
    const drunter = liste.slice(k);
    // Bad und Küche teilen sich die Leitungen: möglichst dieselbe Zeile, möglichst nebeneinander.
    const nassOben = oben.filter((p) => p.art === 'BAD' || p.art === 'KUECHE').length;
    const nassUnten = drunter.filter((p) => p.art === 'BAD' || p.art === 'KUECHE').length;
    const getrennt = nassOben > 0 && nassUnten > 0 ? 90 : 0;
    const soll = (z: Platz[], t: number) => z.reduce((s, p) => s + (ZIEL[p.art] * 100) / t, 0);
    const d = Math.abs(soll(oben, tH) - soll(drunter, tS)) + getrennt;
    if (d < abweichung) {
      abweichung = d;
      beste = [nassNebeneinander(oben), nassNebeneinander(drunter)];
    }
  }
  return beste as [Platz[], Platz[]];
}

function nassNebeneinander(z: Platz[]): Platz[] {
  const bad = z.findIndex((p) => p.art === 'BAD');
  const kueche = z.findIndex((p) => p.art === 'KUECHE');
  if (bad < 0 || kueche < 0 || Math.abs(bad - kueche) === 1) return z;
  const ohne = z.filter((p) => p.art !== 'BAD');
  const k = ohne.findIndex((p) => p.art === 'KUECHE');
  ohne.splice(k + 1, 0, z[bad] as Platz);
  return ohne;
}

export function baueZeile(a: Auftrag, w: Wurf, einseitig = false): Rohbau | null {
  const aw = AUSSENWAND[a.klasse];
  const [tMin, tMax] = TIEFE[a.klasse];
  const flurT = w.ganz(108, 150);
  const tiefe = a.haus?.tiefe ?? (einseitig ? w.ganz(780, 960) : w.ganz(tMin, tMax));
  const tH = einseitig ? w.ganz(200, 250) : Math.round(((tiefe - flurT - 2 * WAND) * w.ganz(42, 54)) / 100);
  const tS = tiefe - flurT - 2 * WAND - tH;
  const { zimmer, nass } = programm(a, w);

  let oben: Platz[];
  let drunter: Platz[];
  if (einseitig) {
    drunter = mische(zimmer, w);
    oben = mische([...nass, { id: 'diele', art: 'FLUR' as const }], w);
  } else {
    [oben, drunter] = verteile([...zimmer, ...nass], tH, tS, w);
  }
  if (oben.length === 0 || drunter.length === 0) return null;

  const ziel = a.flaecheM2x100 * 100; // cm²
  const yS = tH + WAND + flurT + WAND;
  // Ende des Flurs: Kammer, Zimmer über Kopf oder durchlaufend.
  const endeArt = w.aus(['KAMMER', 'STIRN', 'STIRN', 'DURCH'] as const);
  const stirnOben = w.trifft(5_000);
  const grenzen = einseitig ? { ...MAX_BREITE, FLUR: 190 } : MAX_BREITE;
  // Zufall der Breiten vor der Suche ziehen, damit sie für jede Breite gleich bleibt.
  const streu = [...oben, ...drunter].map(() => w.ganz(88, 114));

  const lege = (breite: number): { raeume: Raum[]; netto: number } => {
    let s = 0;
    const zug: Wurf = { ...w, ganz: () => streu[s++ % streu.length] as number };
    const bO = teileZeile(oben, breite, tH, grenzen, zug);
    const bU = teileZeile(drunter, breite, tS, grenzen, zug);
    let rO = legeZeile(oben, bO, 0, 0, tH);
    let rU = legeZeile(drunter, bU, 0, yS, tS);
    const linksO = rO[0] as Raum;
    const linksU = rU[0] as Raum;
    const raeume: Raum[] = [];
    let flurAb = 0;
    let flurBis = breite;
    if (einseitig && endeArt !== 'DURCH') {
      // Die Zimmer an den Enden reichen bis nach hinten, wenn der Raum darüber trotzdem eine Tür zum Flur behält.
      const erstes = rU[0] as Raum;
      const letztes = rU[rU.length - 1] as Raum;
      if (linksO.b >= erstes.b + WAND + 98 || linksO.art === 'FLUR') {
        flurAb = erstes.b + WAND;
        rU = [{ ...erstes, y: tH + WAND, t: erstes.t + WAND + flurT }, ...rU.slice(1)];
      }
      const obenR = rO[rO.length - 1] as Raum;
      if (rU.length > 2 && (obenR.x + 98 <= letztes.x - WAND || obenR.art === 'FLUR')) {
        flurBis = letztes.x - WAND;
        rU = [...rU.slice(0, -1), { ...letztes, y: tH + WAND, t: letztes.t + WAND + flurT }];
      }
    } else if (endeArt === 'STIRN') {
      const wer = stirnOben ? linksO : linksU;
      const tauglich = wer.art !== 'BAD' && wer.art !== 'KUECHE';
      if (tauglich) {
        flurAb = wer.b + WAND;
        if (stirnOben) rO = [{ ...wer, t: wer.t + WAND + flurT }, ...rO.slice(1)];
        else rU = [{ ...wer, y: tH + WAND, t: wer.t + WAND + flurT }, ...rU.slice(1)];
      }
    } else if (endeArt === 'KAMMER') {
      const bis = Math.min(linksO.b, linksU.b) - 100;
      if (bis >= 90 && bis <= 230) {
        raeume.push(raum('kammer', 'ABSTELL', 0, tH + WAND, bis, flurT));
        flurAb = bis + WAND;
      }
    }
    const flur = raum('flur', 'FLUR', flurAb, tH + WAND, flurBis - flurAb, flurT);
    if (einseitig) {
      const d = rO.find((r) => r.id === 'diele') as Raum;
      rO = rO.filter((r) => r.id !== 'diele');
      flur.dazu = [{ x: d.x, y: d.y, b: d.b, t: d.t + WAND + 1 }];
    }
    raeume.push(flur, ...rO, ...rU);
    const netto = raeume.reduce((sum, r) => sum + raumFlaeche(r), 0);
    return { raeume, netto };
  };

  // Die Fläche wächst mit der Breite fast linear: wenige Schritte genügen.
  let breite = Math.round(ziel / (tH + tS + flurT));
  let plan = lege(breite);
  for (let i = 0; i < 6; i++) {
    const d = Math.round((ziel - plan.netto) / (tH + tS + flurT));
    if (d === 0) break;
    breite += d;
    if (breite < 300 || breite > 1_900) return null;
    plan = lege(breite);
  }
  if (!sauber(plan.raeume)) return null;
  const flur = plan.raeume.find((r) => r.id === 'flur') as Raum;

  const diele = flur.dazu?.[0];
  const treppe: Rechteck = diele
    ? { x: diele.x - 60, y: -aw - 200, b: diele.b + 120, t: 200 }
    : (a.haus ? a.haus.treppe === 'HOF' : w.trifft(6_500))
      ? { x: breite + TRENNWAND, y: 0, b: 235, t: tH + WAND + flurT }
      : { x: breite + TRENNWAND, y: tH + WAND, b: 235, t: tiefe - tH - WAND };
  const bau: Rohbau = {
    haustyp: einseitig ? 'EINSEITIG' : 'ZEILE',
    umriss: rahmen(-TRENNWAND, -aw, breite + TRENNWAND, tiefe + aw),
    raeume: plan.raeume,
    tueren: [],
    fenster: [],
    treppenhaus: treppe,
  };
  const eingang = wohnungstuer(treppe, flur);
  if (!eingang) return null;
  bau.tueren.push(eingang);
  if (!verbinde(bau, 'flur', w)) return null;

  // Am Ende der Zeile gibt es Fenster in der Giebelwand.
  const giebel = !einseitig && w.trifft(1_800);
  for (const r of bau.raeume) {
    if (r.art === 'FLUR' || r.art === 'ABSTELL') continue;
    if (!einseitig && r.y === 0) bau.fenster.push(...setzeFenster(r, 'HOF', a.klasse, w));
    if (unten(r) === tiefe) bau.fenster.push(...setzeFenster(r, 'STRASSE', a.klasse, w));
    if (giebel && r.x === 0 && r.art !== 'BAD' && r.art !== 'KUECHE')
      bau.fenster.push(...setzeFenster(r, 'LINKS', a.klasse, w, TRENNWAND));
  }
  legeBalkon(bau, a, w, tiefe);
  return bau;
}

const BALKON_BP = { ALTBAU: 3_500, NACHKRIEG: 6_500, MODERN: 8_800, JUNG: 9_500 } as const;
const BALKON_T = { ALTBAU: [100, 150], NACHKRIEG: [95, 145], MODERN: [130, 190], JUNG: [160, 230] } as const;

/** Balkon meist vor dem Wohnzimmer, manchmal vor Küche oder Schlafzimmer; Hofseite geht vor. */
export function legeBalkon(bau: Rohbau, a: Auftrag, w: Wurf, tiefe: number): void {
  if (!w.trifft(BALKON_BP[a.klasse])) return;
  const wunsch: RaumArt[] = w.trifft(7_500)
    ? ['WOHNKUECHE', 'WOHNEN', 'KUECHE', 'SCHLAFEN']
    : ['KUECHE', 'SCHLAFEN', 'WOHNKUECHE', 'WOHNEN'];
  const [von, bis] = BALKON_T[a.klasse];
  const tief = w.ganz(von, bis);
  for (const art of wunsch) {
    const r = bau.raeume.find((x) => x.art === art);
    if (!r || r.b < 200) continue;
    const hof = r.y === 0 && bau.fenster.some((f) => f.raum === r.id && f.seite === 'HOF');
    const strasse = unten(r) === tiefe && a.klasse !== 'ALTBAU';
    if (!hof && !strasse) continue;
    setzeBalkon(bau, r, hof ? 'HOF' : 'STRASSE', a.klasse, tief, w);
    return;
  }
}

/** Kleine Wohnung im Mehrspänner: hinten Bad, Flur und Küche ohne Fenster, vorn ein oder zwei Zimmer. */
export function baueEinseitigKlein(a: Auftrag, w: Wurf): Rohbau | null {
  const aw = AUSSENWAND[a.klasse];
  const tH = w.ganz(190, 250);
  // Oben müssen Küche, Flur und Bad nebeneinander passen: Kleine Wohnungen werden deshalb flacher.
  const tiefste = Math.floor((a.flaecheM2x100 * 100) / 455) - tH;
  const tS = a.zimmer === 1 ? w.ganz(320, Math.max(330, Math.min(600, tiefste))) : w.ganz(400, 600);
  const tiefe = tH + WAND + tS;
  const { zimmer, nass } = programm(a, w);
  const bad = nass[0] as Platz;
  const kueche = nass[1];
  const flurP: Platz = { id: 'flur', art: 'FLUR' };
  // Der Flur liegt in der Mitte, damit beide Zimmer eine Tür bekommen.
  const seiten = w.trifft(5_000) ? [bad, kueche] : [kueche, bad];
  const oben = [seiten[0], flurP, seiten[1]].filter((p): p is Platz => p !== undefined);
  const drunter = mische(zimmer, w);
  const breite = Math.round(
    (a.flaecheM2x100 * 100 + 2 * WAND * tH + (drunter.length - 1) * WAND * tS) / (tH + tS),
  );
  if (breite < 330 || breite > 1_100) return null;
  const bO = teileZeile(
    oben,
    breite,
    tH,
    { BAD: 230, FLUR: w.ganz(a.zimmer === 1 ? 130 : 205, 260), KUECHE: 330 },
    w,
  );
  const bU = teileZeile(drunter, breite, tS, {}, w);
  // Meist trifft die Trennwand auf den Flur, dann haben beide Zimmer eine eigene Tür.
  if (bU.length === 2 && w.trifft(7_500)) {
    const flurX = (bO[0] as number) + WAND;
    const flurB = bO[1] as number;
    const wand = Math.max(flurX + 97, Math.min(flurX + flurB - 97 - WAND, bU[0] as number));
    if (flurB >= 2 * 97 + WAND) {
      bU[0] = wand;
      bU[1] = breite - WAND - wand;
    }
  }
  const rO = legeZeile(oben, bO, 0, 0, tH);
  const rU = legeZeile(drunter, bU, 0, tH + WAND, tS);
  const raeume = [...rO, ...rU];
  const flur = raeume.find((r) => r.id === 'flur') as Raum;
  if (!sauber(raeume) || !amFlur(flur, rU[0] as Raum)) {
    if (!rU.some((r) => amFlur(flur, r))) return null;
  }
  const treppe: Rechteck = { x: flur.x - 70, y: -aw - 200, b: flur.b + 140, t: 200 };
  const bau: Rohbau = {
    haustyp: 'EINSEITIG',
    umriss: rahmen(-TRENNWAND, -aw, breite + TRENNWAND, tiefe + aw),
    raeume,
    tueren: [],
    fenster: [],
    treppenhaus: treppe,
  };
  const eingang = wohnungstuer(treppe, flur);
  if (!eingang) return null;
  bau.tueren.push(eingang);
  if (!verbinde(bau, 'flur', w)) return null;
  for (const r of rU) bau.fenster.push(...setzeFenster(r, 'STRASSE', a.klasse, w));
  legeBalkon(bau, a, w, tiefe);
  return bau;
}
