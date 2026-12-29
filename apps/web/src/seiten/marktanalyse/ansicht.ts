/**
 * Marktanalyse (Sprint ZP): Mitte der Angebote je Region und je Plattform. Rechnet nur mit Exposé-Angaben, also mit dem, was jeder
 * Suchende sieht. Preis, Miete und Rendite gelten für Eigentumswohnungen, Häuser gibt es je Region zu wenige.
 */
import type { Inserat, WeltLand } from '@immo/sim-core';
import type { MarktZeile } from '../markt/ansicht.ts';
import { PLATTFORM_WERTE } from '../markt/suche.ts';
import { median, VERGLEICH_MINDESTENS } from '../markt/vergleichspreis.ts';
import type { AnalyseSpalte, AnalyseSuche } from './suche.ts';

export interface RegionZeile {
  id: string;
  name: string;
  land: WeltLand;
  /** Alle aktiven Angebote, Häuser eingeschlossen. */
  anzahl: number;
  /** Mitte der Wohnungen; `null` bei weniger als fünf. */
  preisJeM2Cent: number | null;
  mieteJeM2Cent: number | null;
  renditeBp: number | null;
  /** Mitte der Monate am Markt. */
  dauer: number | null;
  /** Anteil der Angebote mit gesenktem Preis in Basispunkten. */
  gesenktBp: number | null;
  /** Veränderung des Preisniveaus in zwölf Monaten; `null`, solange kein Jahr aufgezeichnet ist. */
  trendBp: number | null;
}

const mitte = (werte: readonly number[]): number | null =>
  werte.length >= VERGLEICH_MINDESTENS ? Math.round(median(werte)) : null;

export function regionZeilen(
  regionen: readonly { id: string; name: string; land: WeltLand }[],
  markt: readonly MarktZeile[],
  trend: (regionId: string) => number | null = () => null,
): RegionZeile[] {
  const je = new Map<string, MarktZeile[]>();
  for (const z of markt) {
    const g = je.get(z.regionId);
    if (g) g.push(z);
    else je.set(z.regionId, [z]);
  }
  return regionen.map(({ id, name, land }) => {
    const alle = je.get(id) ?? [];
    const wohnungen = alle.filter((z) => z.art === 'ETW');
    const vermietet = wohnungen.filter((z) => z.istMieteCent > 0 && z.flaecheM2 > 0);
    return {
      id,
      name,
      land,
      anzahl: alle.length,
      preisJeM2Cent: mitte(wohnungen.map((z) => z.preisJeM2Cent)),
      mieteJeM2Cent: mitte(vermietet.map((z) => z.istMieteCent / z.flaecheM2)),
      renditeBp: mitte(vermietet.map((z) => z.bruttorenditeBp)),
      dauer: alle.length >= VERGLEICH_MINDESTENS ? median(alle.map((z) => z.alterMonate)) : null,
      gesenktBp:
        alle.length >= VERGLEICH_MINDESTENS
          ? Math.round((alle.filter((z) => z.preisgesenkt).length * 10_000) / alle.length)
          : null,
      trendBp: trend(id),
    };
  });
}

const WERT: Readonly<Record<Exclude<AnalyseSpalte, 'name'>, (z: RegionZeile) => number | null>> = {
  anzahl: (z) => z.anzahl,
  preis: (z) => z.preisJeM2Cent,
  miete: (z) => z.mieteJeM2Cent,
  rendite: (z) => z.renditeBp,
  dauer: (z) => z.dauer,
  gesenkt: (z) => z.gesenktBp,
  trend: (z) => z.trendBp,
};
/** Übliche Richtung: Beim Preis ist wenig gesucht, sonst viel. */
export const AUFSTEIGEND: ReadonlySet<AnalyseSpalte> = new Set(['name', 'preis']);

/** Richtung, in der die Spalte gerade steht. */
export function richtung(s: AnalyseSuche): 'auf' | 'ab' {
  return AUFSTEIGEND.has(s.sort ?? 'rendite') !== (s.um === true) ? 'auf' : 'ab';
}

/** Filtert nach Land und sortiert; Regionen ohne Wert stehen immer am Ende. */
export function sortiereRegionen(zeilen: readonly RegionZeile[], s: AnalyseSuche): RegionZeile[] {
  const spalte = s.sort ?? 'rendite';
  const v = richtung(s) === 'auf' ? 1 : -1;
  const name = (a: RegionZeile, b: RegionZeile) => a.name.localeCompare(b.name, 'de');
  const im = s.land ? zeilen.filter((z) => z.land === s.land) : [...zeilen];
  if (spalte === 'name') return im.sort((a, b) => v * name(a, b));
  const f = WERT[spalte];
  return im.sort((a, b) => {
    const [x, y] = [f(a), f(b)];
    if (x === null || y === null) return x === y ? name(a, b) : x === null ? 1 : -1;
    return v * (x - y) || name(a, b);
  });
}

export interface PlattformZeile {
  plattform: Inserat['plattform'];
  inserate: number;
  /** Angebote, die auf keiner anderen Plattform stehen. */
  nurHier: number;
  /** Gelöscht und neu eingestellt: sieht frischer aus, als es ist. */
  neuEingestellt: number;
  /** Zeigt nach einer Senkung noch den alten Preis. */
  alterPreis: number;
}

export function plattformZeilen(markt: readonly MarktZeile[]): PlattformZeile[] {
  return PLATTFORM_WERTE.map((plattform) => {
    const x = { plattform, inserate: 0, nurHier: 0, neuEingestellt: 0, alterPreis: 0 };
    for (const z of markt) {
      const i = z.inserate.find((k) => k.plattform === plattform);
      if (!i) continue;
      x.inserate++;
      if (z.inserate.length === 1) x.nurHier++;
      if (i.seit > (z.inserate[0]?.seit ?? i.seit) + 1) x.neuEingestellt++;
      if (i.preisCent !== z.preisCent) x.alterPreis++;
    }
    return x;
  });
}
