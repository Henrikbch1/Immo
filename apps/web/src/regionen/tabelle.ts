/** Zeilen und Sortierung der Gebietstabelle (Z4). Reine Aufbereitung, ohne React. */
import { bestandsmieteFuer, referenzregionFuer } from '@immo/data';
import { dichteJeQkm, type Gebiet, type GebietsEbene } from '@immo/geo';
import { type MpbAnteil, type MpbGemeinde, mpbTabellenText } from './mietrecht.ts';

export interface GebietZeile {
  gebiet: Gebiet;
  dichte: number;
  /** Bestandsmiete des Kreises oder Landes, Cent je m² (ZL); 0 ohne Wert. */
  mieteCent: number;
  mpb: string;
  referenz: boolean;
}

export type SortSchluessel = 'name' | 'einwohner' | 'flaeche' | 'dichte' | 'miete';
export type SortRichtung = 'auf' | 'ab';
export interface Sortierung {
  schluessel: SortSchluessel;
  richtung: SortRichtung;
}

export const EBENE_TEXT: Readonly<Record<GebietsEbene, string>> = {
  land: 'Land',
  kreis: 'Kreis',
  gemeindeverband: 'Gemeindeverband',
  gemeinde: 'Gemeinde',
};

export function baueZeilen(
  liste: readonly Gebiet[],
  mpb: MpbGemeinde,
  anteile: ReadonlyMap<string, MpbAnteil>,
): GebietZeile[] {
  return liste.map((gebiet) => ({
    gebiet,
    dichte: dichteJeQkm(gebiet),
    mieteCent: bestandsmieteFuer(gebiet.ars)?.centJeM2 ?? 0,
    mpb: mpbTabellenText(gebiet, mpb, anteile),
    referenz: referenzregionFuer(gebiet.ars) !== undefined,
  }));
}

const namenVergleich = new Intl.Collator('de');

function wert(z: GebietZeile, s: Exclude<SortSchluessel, 'name'>): number {
  if (s === 'einwohner') return z.gebiet.einwohner;
  if (s === 'flaeche') return z.gebiet.flaecheHa;
  if (s === 'miete') return z.mieteCent;
  return z.dichte;
}

/** Sortiert stabil; bei Gleichstand entscheidet die ARS. Gibt eine neue Liste zurück. */
export function sortiereZeilen(zeilen: readonly GebietZeile[], sort: Sortierung): GebietZeile[] {
  const faktor = sort.richtung === 'auf' ? 1 : -1;
  return [...zeilen].sort((a, b) => {
    const d =
      sort.schluessel === 'name'
        ? namenVergleich.compare(a.gebiet.name, b.gebiet.name)
        : wert(a, sort.schluessel) - wert(b, sort.schluessel);
    if (d !== 0) return d * faktor;
    return a.gebiet.ars < b.gebiet.ars ? -1 : a.gebiet.ars > b.gebiet.ars ? 1 : 0;
  });
}

/** Nächster Sortierzustand beim Klick auf eine Spalte: erst aufsteigend (Name) bzw. absteigend (Zahlen). */
export function naechsteSortierung(aktuell: Sortierung | undefined, schluessel: SortSchluessel): Sortierung {
  if (aktuell?.schluessel === schluessel) {
    return { schluessel, richtung: aktuell.richtung === 'auf' ? 'ab' : 'auf' };
  }
  return { schluessel, richtung: schluessel === 'name' ? 'auf' : 'ab' };
}

export interface Filter {
  suche: string;
  ebene: GebietsEbene | 'alle';
  nurReferenz: boolean;
}

/**
 * Filtert die Zeilen. Mit Suchtext in der Reihenfolge der Suche (Treffer am Wortanfang zuerst),
 * sonst in ARS-Reihenfolge (Land, darunter seine Kreise und Gemeinden).
 */
export function filtereZeilen(
  zeilen: readonly GebietZeile[],
  nachArs: ReadonlyMap<string, GebietZeile>,
  suche: (text: string, optionen: { ebene?: GebietsEbene; limit: number }) => Gebiet[],
  filter: Filter,
): GebietZeile[] {
  const text = filter.suche.trim();
  let basis: GebietZeile[];
  if (text) {
    const treffer = suche(text, {
      ...(filter.ebene === 'alle' ? {} : { ebene: filter.ebene }),
      limit: zeilen.length,
    });
    basis = treffer.map((g) => nachArs.get(g.ars)).filter((z): z is GebietZeile => z !== undefined);
  } else {
    basis = filter.ebene === 'alle' ? [...zeilen] : zeilen.filter((z) => z.gebiet.ebene === filter.ebene);
  }
  return filter.nurReferenz ? basis.filter((z) => z.referenz) : basis;
}
