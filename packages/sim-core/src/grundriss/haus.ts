/**
 * Mehrfamilienhaus als Ganzes (ADR 0014): erst das Haus mit Tiefe und Treppenhaus, dann die Wohnungen darin. Wohnungen übereinander
 * haben denselben Grundriss, links und rechts teilen sich das Treppenhaus. Alle Pläne liegen in denselben Achsen wie der Lageplan.
 *
 * Häuser aus Spielständen vor dieser Fassung haben je Einheit eine eigene Fläche. Sie bekommen je Fläche einen eigenen Plan mit
 * gleicher Tiefe, das Haus ist dann so breit wie sein breitestes Geschoss.
 */
import { type Baujahrklasse, baujahrklasse, bewertungParameter } from '../bewertung/parameter.ts';
import { hausAufteilung, type Wohnlage } from './aufteilung.ts';
import { type Auftrag, rahmen as umrahme } from './bau.ts';
import { type Eingerichtet, type GrundrissZufall, spiegle, waehle, zimmerzahl } from './erzeuge.ts';
import { rechts, unten, wurf } from './geometrie.ts';
import { TIEFE, TRENNWAND } from './masse.ts';
import type { Grundriss, Haustyp, Rechteck, Richtung } from './typen.ts';

export interface HausAuftrag {
  /** Flächen laut Exposé in der Reihenfolge der Einheiten. */
  flaechenM2x100: readonly number[];
  baujahr: number;
  bremen?: boolean;
}

export interface HausWohnung extends Wohnlage {
  grundriss: Grundriss;
}

export interface Hausplan {
  klasse: Baujahrklasse;
  geschosse: number;
  wohnungen: HausWohnung[];
  treppenhaus: Rechteck;
  /** Erdgeschoss rechts ohne Wohnung: Keller- und Fahrradräume. */
  nebenraeume: boolean;
}

type Plan = Eingerichtet & { zimmer: number };

/** Flachere Häuser für kleine Wohnungen, die sonst zu schmal würden (cm). */
const FLACHE_TIEFEN = [900, 820, 760] as const;
/** So weit werden die Grenzen gelockert, bevor beide Seiten eine eigene Tiefe bekommen. */
const MILDE_GEMEINSAM = 2;
const MILDE_HOECHSTENS = 8;

function verschiebe(p: Plan, dx: number, dy: number): Plan {
  const re = <T extends Rechteck>(r: T): T => ({ ...r, x: r.x + dx, y: r.y + dy });
  return {
    ...p,
    umriss: p.umriss.map(([x, y]): [number, number] => [x + dx, y + dy]),
    raeume: p.raeume.map((r) => ({ ...re(r), ...(r.dazu ? { dazu: r.dazu.map(re) } : {}) })),
    tueren: p.tueren.map(re),
    fenster: p.fenster.map(re),
    ...(p.balkon ? { balkon: re(p.balkon) } : {}),
    treppenhaus: re(p.treppenhaus),
    moebel: p.moebel.map(re),
  };
}

/** Haus zu den Einheiten eines Exposés. Gleiche Eingaben ergeben immer dasselbe Haus. */
export function erzeugeHaus(h: HausAuftrag, zufall: GrundrissZufall): Hausplan {
  const lagen = hausAufteilung(h.flaechenM2x100.length);
  const klasse = baujahrklasse(h.baujahr, bewertungParameter());
  const kopf = wurf(zufall('haus'));
  const strasse = kopf.ganz(0, 7) as Richtung;
  const treppe = kopf.trifft(6_500) ? ('HOF' as const) : ('STRASSE' as const);
  const reihenhaus = kopf.trifft(h.bremen ? 7_000 : 2_000);
  const zweispaenner = lagen.some((l) => l.stapel === 1);
  // Übereinander gleiche Fläche heißt gleicher Plan. Kleine zuerst: Sie entscheiden, ob eine Tiefe taugt.
  const arten = [
    ...new Map(
      lagen.map((l) => {
        const flaeche = h.flaechenM2x100[l.nr - 1] as number;
        return [`${l.stapel}-${flaeche}`, { stapel: l.stapel, flaeche }] as const;
      }),
    ),
  ];
  arten.sort((a, b) => a[1].flaeche - b[1].flaeche || a[1].stapel - b[1].stapel);
  const [von, bis] = TIEFE[klasse];
  const tiefen = [...Array.from({ length: 4 }, () => kopf.ganz(von, bis)), ...FLACHE_TIEFEN];

  const zeichne = (typ: Haustyp, art: (typeof arten)[number][1], tiefe: number, milde: number) => {
    const w = wurf(zufall('stapel', art.stapel));
    const zimmer = Math.max(1, zimmerzahl(art.flaeche / 100, klasse === 'ALTBAU', w) - Math.floor(milde / 2));
    const a: Auftrag = {
      flaecheM2x100: art.flaeche,
      baujahr: h.baujahr,
      klasse,
      zimmer,
      haus: { tiefe, treppe },
    };
    const plan = waehle(typ, a, milde, strasse, w.ganz(0, 9_999), (...s) =>
      zufall('stapel', art.stapel, tiefe, ...s),
    );
    return plan ? { ...(art.stapel === 1 ? spiegle(plan) : plan), zimmer } : null;
  };
  const alle = (typ: Haustyp, tiefe: number, milde: number): Map<string, Plan> | null => {
    const plaene = new Map<string, Plan>();
    for (const [schluessel, art] of arten) {
      const plan = zeichne(typ, art, tiefe, milde);
      if (!plan) return null;
      plaene.set(schluessel, plan);
    }
    return plaene;
  };

  // Drei Wohnungen übereinander im schmalen Altbau: das Bremer Haus.
  const bremer = !zweispaenner && klasse === 'ALTBAU' && reihenhaus && arten.length === 1;
  for (let milde = 0; milde <= MILDE_GEMEINSAM; milde++) {
    const wege: [Haustyp, number][] = tiefen.map((t) => ['ZEILE', t]);
    if (bremer) wege.unshift(['REIHENHAUS', 0]);
    for (const [typ, tiefe] of wege) {
      const plaene = alle(typ, tiefe, milde);
      if (plaene) return setzeZusammen(lagen, h, plaene, klasse, strasse);
    }
  }
  // Sehr kleine neben sehr großen Wohnungen: Jede bekommt ihre Tiefe, das Haus hat dann zum Hof hin einen Versatz.
  const plaene = new Map<string, Plan>();
  for (const [schluessel, art] of arten) {
    let plan: Plan | null = null;
    for (let milde = 0; milde <= MILDE_HOECHSTENS && !plan; milde++)
      for (const tiefe of tiefen) {
        plan = zeichne('ZEILE', art, tiefe, milde);
        if (plan) break;
      }
    if (!plan) throw new RangeError(`Kein Haus für ${h.flaechenM2x100.join(', ')} / ${h.baujahr}`);
    plaene.set(schluessel, plan);
  }
  return setzeZusammen(lagen, h, plaene, klasse, strasse);
}

const front = (p: Pick<Plan, 'umriss'>) => Math.max(...p.umriss.map((q) => q[1]));

function setzeZusammen(
  lagen: readonly Wohnlage[],
  h: HausAuftrag,
  plaene: ReadonlyMap<string, Plan>,
  klasse: Baujahrklasse,
  strasse: Richtung,
): Hausplan {
  // Das Treppenhaus steht bei x = 0 und reicht so weit, dass alle Wohnungstüren daran liegen. Zur Straße schließen alle bündig ab.
  const linie = Math.max(...[...plaene.values()].map(front));
  const amPlatz = new Map(
    [...plaene].map(([k, p]) => [k, verschiebe(p, -p.treppenhaus.x, linie - front(p))] as const),
  );
  const treppen = [...amPlatz.values()].map((p) => p.treppenhaus);
  const y = Math.min(...treppen.map((t) => t.y));
  const treppenhaus: Rechteck = {
    x: 0,
    y,
    b: Math.max(...treppen.map((t) => t.b)),
    t: Math.max(...treppen.map(unten)) - y,
  };
  const geschosse = Math.max(...lagen.map((l) => l.etage)) + 1;
  return {
    klasse,
    geschosse,
    treppenhaus,
    nebenraeume: lagen.some((l) => l.stapel === 1) && lagen.length % 2 === 1,
    wohnungen: lagen.map((l) => {
      const p = amPlatz.get(`${l.stapel}-${h.flaechenM2x100[l.nr - 1]}`) as Plan;
      return { ...l, grundriss: { ...p, treppenhaus, strasse, etage: l.etage, geschosse } };
    }),
  };
}

/** Außenkanten des ganzen Hauses. Sind beide Seiten verschieden tief, springt die Hofseite am Treppenhaus zurück. */
export function hausUmriss(h: Pick<Hausplan, 'wohnungen' | 'treppenhaus'>): [number, number][] {
  const seite = (stapel: 0 | 1) =>
    h.wohnungen.filter((w) => w.stapel === stapel).flatMap((w) => w.grundriss.umriss);
  const links = seite(0);
  const daneben = seite(1);
  const x0 = Math.min(...links.map((p) => p[0]));
  const x1 = Math.max(rechts(h.treppenhaus) + TRENNWAND, ...daneben.map((p) => p[0]));
  const y1 = Math.max(...links.map((p) => p[1]));
  const yL = Math.min(...links.map((p) => p[1]));
  const yR = daneben.length > 0 ? Math.min(...daneben.map((p) => p[1])) : yL;
  if (yL === yR) return umrahme(x0, yL, x1, y1);
  const stufe = yL < yR ? rechts(h.treppenhaus) + TRENNWAND : -TRENNWAND;
  return [
    [x0, yL],
    [stufe, yL],
    [stufe, yR],
    [x1, yR],
    [x1, y1],
    [x0, y1],
  ];
}
