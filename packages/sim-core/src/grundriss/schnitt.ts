/**
 * Bewertet den Schnitt einer Wohnung allein aus der Geometrie: Raumform, Wege, Flur, Licht, Bad, Balkon und Stellflächen. Kein
 * Etikett vom Generator, jede Aussage lässt sich in der Zeichnung nachmessen.
 */
import { pw } from '../parameter/parameter.ts';
import { raumFlaeche } from './geometrie.ts';
import { type Fenster, type Grundriss, type Raum, type Richtung, type Seite, ZIMMER_ARTEN } from './typen.ts';

export const SCHNITT_CODES = ['FORM', 'WEGE', 'LICHT', 'FLUR', 'BAD', 'BALKON', 'MOEBEL'] as const;
export type SchnittCode = (typeof SCHNITT_CODES)[number];
export type Urteil = 'GUT' | 'MITTEL' | 'SCHWACH';

export interface SchnittMerkmal {
  code: SchnittCode;
  punkte: number;
  urteil: Urteil;
  /** Messwerte für den Text der Oberfläche. */
  werte: Record<string, number | string>;
}

export interface Schnitt {
  punkte: number;
  urteil: Urteil;
  merkmale: SchnittMerkmal[];
}

/** Rohbauhöhe der Fenster in cm, für den Vergleich mit der Grundfläche (Zeichenannahme). */
const FENSTER_H = { FENSTER: 145, BALKONTUER: 215 } as const;

export function richtungVon(strasse: Richtung, seite: Seite): Richtung {
  const dreh = { STRASSE: 0, LINKS: 2, HOF: 4, RECHTS: 6 }[seite];
  return ((strasse + dreh) % 8) as Richtung;
}

function urteil(punkte: number): Urteil {
  return punkte >= 75 ? 'GUT' : punkte >= 45 ? 'MITTEL' : 'SCHWACH';
}

function merkmal(code: SchnittCode, punkte: number, werte: SchnittMerkmal['werte']): SchnittMerkmal {
  const p = Math.max(0, Math.min(100, Math.round(punkte)));
  return { code, punkte: p, urteil: urteil(p), werte };
}

export function zimmerVon(g: Pick<Grundriss, 'raeume'>): Raum[] {
  return g.raeume.filter((r) => ZIMMER_ARTEN.includes(r.art));
}

/** Verhältnis der langen zur kurzen Seite × 100. */
export function verhaeltnis(r: Raum): number {
  return Math.round((100 * Math.max(r.b, r.t)) / Math.min(r.b, r.t));
}

function form(g: Grundriss): SchnittMerkmal {
  const gut = pw('grundriss.form.gut');
  const schlauch = pw('grundriss.form.verhaeltnis');
  const mindest = pw('grundriss.zimmer.mindest') * 100;
  let summe = 0;
  let schlimmster: { r: Raum; p: number; klein: boolean } | null = null;
  const zimmer = zimmerVon(g);
  for (const r of zimmer) {
    const v = verhaeltnis(r);
    // Linear: gut 100 Punkte, Schlauch 25 Punkte, noch länger geht gegen null.
    const lang = v <= gut ? 100 : 100 - ((v - gut) * 75) / (schlauch - gut);
    const f = raumFlaeche(r);
    const gross = f >= mindest ? 100 : 100 - ((mindest - f) * 200) / mindest;
    const p = Math.max(0, Math.min(lang, gross));
    summe += p;
    if (!schlimmster || p < schlimmster.p) schlimmster = { r, p, klein: gross < lang };
  }
  const s = schlimmster as NonNullable<typeof schlimmster>;
  // Der schlechteste Raum zählt so viel wie der Schnitt aller Zimmer.
  return merkmal('FORM', (summe / zimmer.length + s.p) / 2, {
    raum: s.r.id,
    art: s.r.art,
    breiteCm: Math.min(s.r.b, s.r.t),
    laengeCm: Math.max(s.r.b, s.r.t),
    verhaeltnis: verhaeltnis(s.r),
    grund: s.p >= 75 ? 'KEINER' : s.klein ? 'KLEIN' : 'LANG',
  });
}

/** Räume, durch die man gehen muss, um andere zu erreichen, und die Räume dahinter. */
export function wege(g: Pick<Grundriss, 'raeume' | 'tueren'>): {
  durchgang: string[];
  gefangen: string[];
  /** Je gefangenem Raum der Raum, durch den der Weg führt. */
  durch: Record<string, string>;
} {
  const art = new Map(g.raeume.map((r) => [r.id, r.art]));
  const nachbarn = (id: string) =>
    g.tueren.flatMap((t) => (t.von === id ? [t.nach] : t.nach === id ? [t.von] : []));
  const start = g.tueren.find((t) => t.von === 'TREPPENHAUS')?.nach ?? 'flur';
  const ueber = new Map<string, string | null>([[start, null]]);
  // Erst alles, was über Flure erreichbar ist, dann eine Ebene weiter durch die Zimmer.
  let ebene = [start];
  for (let tiefe = 0; tiefe < 5 && ebene.length > 0; tiefe++) {
    const schlange = [...ebene];
    const naechste: string[] = [];
    while (schlange.length > 0) {
      const id = schlange.shift() as string;
      for (const n of nachbarn(id)) {
        if (n === 'TREPPENHAUS' || ueber.has(n)) continue;
        const durch = art.get(id) === 'FLUR' ? (ueber.get(id) ?? null) : id;
        ueber.set(n, durch);
        if (art.get(n) === 'FLUR') schlange.push(n);
        else naechste.push(n);
      }
    }
    ebene = naechste;
  }
  const gefangen = [...ueber]
    .filter(([id, d]) => d !== null && art.get(id) !== 'FLUR' && art.get(id) !== 'ABSTELL')
    .map(([id]) => id)
    .sort();
  const durch = Object.fromEntries(gefangen.map((id) => [id, ueber.get(id) as string]));
  return { durchgang: [...new Set(Object.values(durch))].sort(), gefangen, durch };
}

function wegeMerkmal(g: Grundriss): SchnittMerkmal {
  const { gefangen, durch } = wege(g);
  const art = new Map(g.raeume.map((r) => [r.id, r.art]));
  // Eine Küche am Wohnzimmer stört wenig, ein Zimmer oder Bad hinter einem anderen sehr.
  const gewicht = (id: string) => (art.get(id) === 'KUECHE' ? 25 : art.get(id) === 'BAD' ? 55 : 60);
  const last = gefangen.reduce((n, id) => n + gewicht(id), 0);
  const amWohnzimmer = (id: string) =>
    art.get(id) === 'KUECHE' && ['WOHNEN', 'WOHNKUECHE'].includes(art.get(durch[id] ?? '') ?? '');
  // Genannt wird der Raum, der am meisten stört. Eine Küche am Wohnzimmer steht nur da, wenn sonst nichts stört.
  const rang = (id: string) => (amWohnzimmer(id) ? 0 : gewicht(id));
  const raum = [...gefangen].sort((a, b) => rang(b) - rang(a))[0] ?? '';
  const p = g.zimmer === 1 ? Math.max(60, 100 - last) : 100 - Math.min(100, last);
  return merkmal('WEGE', p, {
    gefangen: gefangen.length,
    raum,
    art: art.get(raum) ?? '',
    durch: durch[raum] ?? '',
    durchArt: art.get(durch[raum] ?? '') ?? '',
    stoert: raum && !amWohnzimmer(raum) ? 1 : 0,
  });
}

export function wohnflaecheCm2(g: Pick<Grundriss, 'raeume' | 'balkon'>): number {
  const innen = g.raeume.reduce((n, r) => n + raumFlaeche(r), 0);
  const aussen = g.balkon ? (g.balkon.b * g.balkon.t * pw('grundriss.balkon.anteil')) / 10_000 : 0;
  return Math.round(innen + aussen);
}

function flur(g: Grundriss): SchnittMerkmal {
  const gut = pw('grundriss.flur.gut');
  const viel = pw('grundriss.flur.viel');
  const f = g.raeume.filter((r) => r.art === 'FLUR').reduce((n, r) => n + raumFlaeche(r), 0);
  const anteilBp = Math.round((f * 10_000) / wohnflaecheCm2(g));
  const p = anteilBp <= gut ? 100 : 100 - ((anteilBp - gut) * 60) / (viel - gut);
  return merkmal('FLUR', p, { anteilBp, flaecheM2x100: Math.round(f / 100) });
}

/** Fensterfläche eines Raums im Verhältnis zur Grundfläche (bp). */
export function fensterAnteilBp(r: Raum, fenster: readonly Fenster[]): number {
  const licht = fenster
    .filter((f) => f.raum === r.id)
    .reduce((n, f) => n + Math.max(f.lage === 'W' ? f.b : f.t, 0) * FENSTER_H[f.art], 0);
  return Math.round((licht * 10_000) / raumFlaeche(r));
}

function licht(g: Grundriss): SchnittMerkmal {
  const wohnen = zimmerVon(g).find((r) => r.art === 'WOHNEN' || r.art === 'WOHNKUECHE') as Raum;
  const sonne = (seite: Seite) => pw(`grundriss.sonne.${richtungVon(g.strasse, seite)}`);
  const seiten = [...new Set(g.fenster.filter((f) => f.raum === wohnen.id).map((f) => f.seite))].sort(
    (a, b) => sonne(b) - sonne(a),
  );
  const beste = seiten[0] ?? 'STRASSE';
  const alleSeiten = new Set(g.fenster.map((f) => f.seite)).size;
  const quer = alleSeiten >= 2;
  const mindest = pw('grundriss.fenster.anteil');
  const dunkel = zimmerVon(g)
    .map((r) => ({ r, bp: fensterAnteilBp(r, g.fenster) }))
    .filter((x) => x.bp < mindest)
    .sort((a, b) => a.bp - b.bp);
  const p = sonne(beste) * 0.7 + (quer ? 30 : 0) - Math.min(40, dunkel.length * 22);
  return merkmal('LICHT', p, {
    richtung: richtungVon(g.strasse, beste),
    sonne: sonne(beste),
    quer: quer ? 1 : 0,
    dunkel: dunkel.length,
    dunkelRaum: dunkel[0]?.r.id ?? '',
    dunkelBp: dunkel[0]?.bp ?? 0,
  });
}

function bad(g: Grundriss): SchnittMerkmal {
  const b = g.raeume.find((r) => r.art === 'BAD') as Raum;
  const fenster = g.fenster.some((f) => f.raum === b.id);
  const wanne = g.moebel.some((m) => m.art === 'WANNE');
  const p = (fenster ? 60 : 15) + (wanne ? 15 : 0) + (raumFlaeche(b) >= 45_000 ? 25 : 10);
  return merkmal('BAD', p, {
    fenster: fenster ? 1 : 0,
    wanne: wanne ? 1 : 0,
    flaecheM2x100: Math.round(raumFlaeche(b) / 100),
  });
}

function balkon(g: Grundriss): SchnittMerkmal {
  if (!g.balkon) return merkmal('BALKON', 0, { da: 0 });
  const richtung = richtungVon(g.strasse, g.balkon.seite);
  const tief = g.balkon.t >= pw('grundriss.balkon.tiefe');
  const p = 25 + pw(`grundriss.sonne.${richtung}`) * 0.5 + (tief ? 25 : 0);
  const art = g.raeume.find((r) => r.id === g.balkon?.raum)?.art ?? '';
  return merkmal('BALKON', p, { da: 1, richtung, tiefeCm: g.balkon.t, passt: tief ? 1 : 0, art });
}

function moebel(g: Grundriss): SchnittMerkmal {
  const hat = (art: string) => g.moebel.some((m) => m.art === art);
  const zeile = g.moebel.filter((m) => m.art === 'KUECHENZEILE').reduce((n, m) => Math.max(n, m.b, m.t), 0);
  const fehlt: string[] = [];
  if (g.zimmer >= 2 && !hat('DOPPELBETT')) fehlt.push('DOPPELBETT');
  if (!hat('SOFA')) fehlt.push('SOFA');
  if (zeile < 210) fehlt.push('KUECHENZEILE');
  if (!hat('ESSTISCH')) fehlt.push('ESSTISCH');
  const abzug = fehlt.reduce((n, f) => n + (f === 'ESSTISCH' ? 30 : 45), 0);
  return merkmal('MOEBEL', 100 - abzug, { fehlt: fehlt.join(','), zeileCm: zeile });
}

export function bewerteSchnitt(g: Grundriss): Schnitt {
  const merkmale = [form(g), wegeMerkmal(g), licht(g), flur(g), bad(g), balkon(g), moebel(g)];
  const punkte = Math.round(
    merkmale.reduce((n, m) => n + m.punkte * pw(`grundriss.gewicht.${m.code}`), 0) / 100,
  );
  return {
    punkte,
    urteil:
      punkte >= pw('grundriss.schnitt.gut')
        ? 'GUT'
        : punkte < pw('grundriss.schnitt.schwach')
          ? 'SCHWACH'
          : 'MITTEL',
    merkmale,
  };
}
