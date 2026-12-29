/**
 * Preis- und Mietverlauf je Region (Marktanalyse). Gespeichert ist je Quartal ein Stand der beiden Indizes, das reicht für ein
 * Diagramm und hält den Spielstand klein: 60 Regionen brauchen etwa 3 KB im Jahr. Dazwischen wird geradlinig gelesen.
 */
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import type { RegionVerlauf, RegionZustand } from './typen.ts';

/** Monate zwischen zwei gespeicherten Ständen. */
const SCHRITT = 3;
const INDEX_BASIS = 10_000;

/**
 * Verlauf nach dem Schritt im Monat `monat`. Beim ersten Mal kommt der Stand davor dazu: In einem neuen Spiel ist das der
 * Startwert, in einem Spielstand von früher der heutige. Gibt dasselbe Objekt zurück, wenn kein Quartal voll ist.
 */
export function verlaufWeiter(
  alt: RegionVerlauf | undefined,
  davor: RegionZustand,
  danach: RegionZustand,
  monat: MonthIndex,
): RegionVerlauf {
  if (!alt) return { ab: plusMonate(monat, -1), preis: [davor.preisIdx], miete: [davor.mietIdx] };
  if (monat !== alt.ab + SCHRITT * alt.preis.length) return alt;
  return { ab: alt.ab, preis: [...alt.preis, danach.preisIdx], miete: [...alt.miete, danach.mietIdx] };
}

export interface VerlaufPunkt {
  monat: MonthIndex;
  preisIdx: number;
  mietIdx: number;
  /** Niveau je m² in Cent: Startwert der Region mal Index. */
  preisCentJeM2: number;
  mieteCentJeM2: number;
}

/** Alle Quartalsstände der Region und zum Schluss der heutige; leer, solange nichts aufgezeichnet ist. */
export function regionVerlauf(s: Spielstand, welt: Welt, regionId: string): VerlaufPunkt[] {
  const v = s.marktverlauf?.[regionId];
  const z = s.regionen[regionId];
  const r = welt.regionen.find((x) => x.id === regionId);
  if (!v || !z || !r) return [];
  const punkt = (monat: MonthIndex, preisIdx: number, mietIdx: number): VerlaufPunkt => ({
    monat,
    preisIdx,
    mietIdx,
    preisCentJeM2: Math.round((r.etwPreisCentJeM2.wert * preisIdx) / INDEX_BASIS),
    mieteCentJeM2: Math.round((r.mieteCentJeM2.wert * mietIdx) / INDEX_BASIS),
  });
  const alle = v.preis.map((p, i) => punkt(plusMonate(v.ab, SCHRITT * i), p, v.miete[i] as number));
  const heute = punkt(s.uhr.monat, z.preisIdx, z.mietIdx);
  const letzter = alle.at(-1);
  return letzter && letzter.monat >= heute.monat ? alle : [...alle, heute];
}

/** Veränderung in Basispunkten gegenüber dem Stand vor `monate` Monaten; `null`, wenn die Aufzeichnung nicht so weit reicht. */
export function veraenderungBp(
  punkte: readonly VerlaufPunkt[],
  monate: number,
): { preis: number; miete: number } | null {
  const heute = punkte.at(-1);
  if (!heute) return null;
  const ziel = heute.monat - monate;
  const i = punkte.findIndex((p) => p.monat >= ziel);
  const b = punkte[i];
  if (!b || (punkte[0] as VerlaufPunkt).monat > ziel) return null;
  const a = b.monat === ziel ? b : (punkte[i - 1] as VerlaufPunkt);
  const anteil = b === a ? 0 : (ziel - a.monat) / (b.monat - a.monat);
  const damals = (f: (p: VerlaufPunkt) => number) => f(a) + (f(b) - f(a)) * anteil;
  const bp = (f: (p: VerlaufPunkt) => number) => Math.round((f(heute) * 10_000) / damals(f)) - 10_000;
  return { preis: bp((p) => p.preisIdx), miete: bp((p) => p.mietIdx) };
}

/**
 * Beide Indizes der Region im Monat `monat`, zwischen den Quartalsständen geradlinig; `null`, wenn die Aufzeichnung ihn nicht
 * abdeckt. Der laufende Monat ist immer bekannt.
 */
export function indexStand(
  s: Pick<Spielstand, 'marktverlauf' | 'regionen' | 'uhr'>,
  regionId: string,
  monat: MonthIndex,
): { preisIdx: number; mietIdx: number } | null {
  const heute = s.regionen[regionId];
  if (!heute || monat > s.uhr.monat) return null;
  if (monat === s.uhr.monat) return { preisIdx: heute.preisIdx, mietIdx: heute.mietIdx };
  const v = s.marktverlauf?.[regionId];
  if (!v || monat < v.ab) return null;
  const i = Math.floor((monat - v.ab) / SCHRITT);
  const abMonat = v.ab + SCHRITT * i;
  // Nach dem letzten Quartalsstand geht es bis zum heutigen Wert weiter.
  const bisMonat = v.preis[i + 1] === undefined ? s.uhr.monat : abMonat + SCHRITT;
  const zwischen = (reihe: readonly number[], jetzt: number): number => {
    const a = reihe[i] ?? jetzt;
    const b = reihe[i + 1] ?? jetzt;
    return bisMonat <= abMonat ? a : a + ((b - a) * (monat - abMonat)) / (bisMonat - abMonat);
  };
  return { preisIdx: zwischen(v.preis, heute.preisIdx), mietIdx: zwischen(v.miete, heute.mietIdx) };
}

/** Preisveränderung der Region zwischen zwei Monaten in Basispunkten; `null`, wenn die Aufzeichnung den Zeitraum nicht abdeckt. */
export function preisveraenderungBp(
  s: Pick<Spielstand, 'marktverlauf' | 'regionen' | 'uhr'>,
  regionId: string,
  von: MonthIndex,
  bis: MonthIndex,
): number | null {
  const a = indexStand(s, regionId, von);
  const b = indexStand(s, regionId, bis);
  return a && b ? Math.round((b.preisIdx * INDEX_BASIS) / a.preisIdx) - INDEX_BASIS : null;
}
