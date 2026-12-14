/**
 * Replay historischer Marktreihen (02 §2.1, Z19 T2): Monatswerte kommen aus den Zeitreihen des Datenpakets,
 * Quartalswerte stehen in der Quartalsmitte und werden dazwischen log-linear interpoliert (`lnDet`/`expDet`, ADR 0004).
 * Die Reihen liegen nie im Spielstand, sondern kommen wie die Welt von außen; der Spielstand hält nur ihren Hash.
 * Indizes werden auf den Basismonat normiert (dort 10 000), damit die Regionalpreise der Welt (Datenstand heute)
 * in der Vergangenheit im Verhältnis des nationalen Index niedriger liegen.
 */
import { expDet, lnDet } from '../kern/detmath.ts';
import { bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { MakroParameter } from './parameter.ts';
import type { MakroZustand, Regime } from './typen.ts';

export type ReplayReiheId = 'bauzins10' | 'vpi' | 'miete' | 'preis';
export const REPLAY_REIHEN: readonly ReplayReiheId[] = ['bauzins10', 'vpi', 'miete', 'preis'];

/** Eine Reihe in der Form des Datenpakets: Perioden JJJJ-MM oder JJJJ-Qn, ganzzahlige Werte. */
export interface ReplayReihe {
  id: ReplayReiheId;
  einheit: 'bp' | 'index100';
  frequenz: 'monat' | 'quartal';
  /** Kurzname und Herausgeber für Nachrichten und Erklärungen. */
  quelle: string;
  /** Datenstand (ISO-Datum). */
  stand: string;
  punkte: readonly (readonly [string, number])[];
}

export type MakroReihen = Readonly<Record<ReplayReiheId, ReplayReihe>>;

/** Stützstelle einer Periode: Monat selbst oder Quartalsmitte (Februar, Mai, August, November). */
export function stuetzMonat(periode: string): MonthIndex {
  const m = /^(\d{4})-(?:(0[1-9]|1[0-2])|Q([1-4]))$/.exec(periode);
  if (!m) throw new RangeError(`Periode „${periode}“ ist weder JJJJ-MM noch JJJJ-Qn`);
  const jahr = Number(m[1]);
  return m[2] !== undefined ? monthIndex(jahr, Number(m[2])) : monthIndex(jahr, Number(m[3]) * 3 - 1);
}

interface Stuetze {
  monat: MonthIndex;
  wert: number;
}

const cache = new WeakMap<ReplayReihe, readonly Stuetze[]>();

function stuetzen(r: ReplayReihe): readonly Stuetze[] {
  let s = cache.get(r);
  if (!s) {
    s = r.punkte.map(([p, w]) => ({ monat: stuetzMonat(p), wert: w }));
    cache.set(r, s);
  }
  return s;
}

/** Erster und letzter Monat, für den die Reihe einen Wert liefert. */
export function reiheSpanne(r: ReplayReihe): { von: MonthIndex; bis: MonthIndex } | null {
  const s = stuetzen(r);
  const a = s[0];
  const b = s[s.length - 1];
  return a && b ? { von: a.monat, bis: b.monat } : null;
}

/**
 * Wert der Reihe im Monat (ungerundet): an einer Stützstelle exakt, dazwischen bei Indizes log-linear, bei Zinsen
 * linear. Außerhalb der Spanne `undefined` (Lücke, nie fortgeschrieben).
 */
export function replayWert(r: ReplayReihe, monat: MonthIndex): number | undefined {
  const s = stuetzen(r);
  let lo = 0;
  let hi = s.length - 1;
  const erst = s[0];
  const letzt = s[hi];
  if (!erst || !letzt || monat < erst.monat || monat > letzt.monat) return undefined;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((s[mid] as Stuetze).monat <= monat) lo = mid;
    else hi = mid;
  }
  const a = s[lo] as Stuetze;
  const b = s[hi] as Stuetze;
  if (a.monat === monat) return a.wert;
  if (b.monat === monat) return b.wert;
  const t = (monat - a.monat) / (b.monat - a.monat);
  if (r.einheit === 'bp') return a.wert + (b.wert - a.wert) * t;
  return a.wert * expDet(t * lnDet(b.wert / a.wert));
}

/** Monate einer Spanne, in denen eine der Reihen keinen Wert hat, je Reihe als erster fehlender Monat. */
export function replayLuecken(
  reihen: Partial<MakroReihen> | null | undefined,
  von: MonthIndex,
  bis: MonthIndex,
): { reihe: ReplayReiheId; ab: MonthIndex | null }[] {
  const luecken: { reihe: ReplayReiheId; ab: MonthIndex | null }[] = [];
  for (const id of REPLAY_REIHEN) {
    const r = reihen?.[id];
    if (!r) {
      luecken.push({ reihe: id, ab: null });
      continue;
    }
    // Die Jahresrate braucht den VPI zwölf Monate vor dem Start.
    const erster = id === 'vpi' ? von - 12 : von;
    const sp = reiheSpanne(r);
    if (!sp || sp.von > erster) luecken.push({ reihe: id, ab: erster as MonthIndex });
    else if (sp.bis < bis) luecken.push({ reihe: id, ab: (sp.bis + 1) as MonthIndex });
  }
  return luecken;
}

/** Basismonat der Normierung: letzte Stützstelle des Preisindex (Datenstand, auf den sich die Welt bezieht). */
export function replayBasis(reihen: MakroReihen): MonthIndex {
  const sp = reiheSpanne(reihen.preis);
  if (!sp) throw new RangeError('Preisreihe ohne Werte');
  return sp.bis;
}

function pflicht(r: ReplayReihe, monat: MonthIndex): number {
  const w = replayWert(r, monat);
  if (w === undefined) throw new RangeError(`Reihe ${r.id} hat keinen Wert für Monat ${monat} (Lücke)`);
  return w;
}

const BP = 10_000;
const VPI_BASIS = 1_000_000;

/** Regime im Replay (nie sichtbar, INV-37): STRESS nach starkem Zinsanstieg, BOOM bei starkem Preisanstieg. */
export function replayRegime(reihen: MakroReihen, monat: MonthIndex, p: MakroParameter): Regime {
  const vorJahr = (monat - 12) as MonthIndex;
  const zins = replayWert(reihen.bauzins10, monat);
  const zinsVor = replayWert(reihen.bauzins10, vorJahr);
  if (zins !== undefined && zinsVor !== undefined && zins - zinsVor >= p.replay.stressAnstiegBp)
    return 'STRESS';
  const preis = replayWert(reihen.preis, monat);
  const preisVor = replayWert(reihen.preis, vorJahr);
  if (
    preis !== undefined &&
    preisVor !== undefined &&
    ((preis - preisVor) * BP) / preisVor >= p.replay.boomPreisBp
  )
    return 'BOOM';
  return 'NORMAL';
}

/**
 * Makrozustand im Monat aus den Reihen. `startMonat` ist der Spielstart (Basis des VPI-Niveaus), `vor` der Zustand des
 * Vormonats (für die Regimedauer). Ganzzahlig gerundet wie der Modellschritt.
 */
export function replayZustand(
  reihen: MakroReihen,
  monat: MonthIndex,
  startMonat: MonthIndex,
  p: MakroParameter,
  vor?: MakroZustand,
): MakroZustand {
  const basis = replayBasis(reihen);
  const vpi = pflicht(reihen.vpi, monat);
  const vpiVorjahr = pflicht(reihen.vpi, (monat - 12) as MonthIndex);
  const regime = replayRegime(reihen, monat, p);
  const alt = vor?.regime ?? 'NORMAL';
  return {
    bauzins10Bp: bp(roundHalfAwayFromZero(pflicht(reihen.bauzins10, monat))),
    vpiJahresrateBp: bp(roundHalfAwayFromZero(((vpi - vpiVorjahr) * BP) / vpiVorjahr)),
    preisIdxNat: roundHalfAwayFromZero(
      (p.start.preisIdxNat * pflicht(reihen.preis, monat)) / pflicht(reihen.preis, basis),
    ),
    mietIdxNat: roundHalfAwayFromZero(
      (p.start.mietIdxNat * pflicht(reihen.miete, monat)) / pflicht(reihen.miete, basis),
    ),
    vpiIdx: roundHalfAwayFromZero((VPI_BASIS * vpi) / pflicht(reihen.vpi, startMonat)),
    regime,
    regimeDauer: vor && regime === alt ? (vor.regimeDauer ?? 0) + 1 : 0,
  };
}

/** Prüfsumme-taugliche, sortierte Kurzform der Reihen (nur Daten, für `meta.szenario.reihenHash`). */
export function reihenSchluessel(
  reihen: MakroReihen,
): Record<ReplayReiheId, readonly (readonly [string, number])[]> {
  return {
    bauzins10: reihen.bauzins10.punkte,
    miete: reihen.miete.punkte,
    preis: reihen.preis.punkte,
    vpi: reihen.vpi.punkte,
  };
}

/**
 * Sichtbare Punkte einer Reihe bis einschließlich `bisMonat` (INV-37): die Spieler-Sicht bekommt nie einen Wert aus der
 * Zukunft, auch keinen Quartalswert, dessen Stützstelle nach dem aktuellen Monat liegt.
 */
export function sichtbareWerte(
  r: ReplayReihe,
  von: MonthIndex,
  bisMonat: MonthIndex,
): { monat: MonthIndex; wert: number }[] {
  const aus: { monat: MonthIndex; wert: number }[] = [];
  for (let m = von; m <= bisMonat; m++) {
    const w = replayWert(r, m as MonthIndex);
    // Zwischen zwei Quartalen braucht die Interpolation die nächste Stützstelle: erst sichtbar, wenn sie erreicht ist.
    if (w === undefined) continue;
    if (r.frequenz === 'quartal' && !stuetzeErreicht(r, m as MonthIndex, bisMonat)) continue;
    aus.push({ monat: m as MonthIndex, wert: w });
  }
  return aus;
}

function stuetzeErreicht(r: ReplayReihe, monat: MonthIndex, bisMonat: MonthIndex): boolean {
  for (const s of stuetzen(r)) if (s.monat >= monat) return s.monat <= bisMonat;
  return false;
}
