/**
 * Welt (Z6): statische Regionaldaten, die von außen kommen (Web baut sie aus `@immo/data`). Der Kern speichert nur
 * Ids und den Hash (`meta.weltHash`), nie die Welt selbst (02 §1.2, Z06 Architektur).
 */
import type { EreignisKatalogEintrag } from '../ereignisse/typen.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import type { MakroReihen } from '../makro/replay.ts';
import type { Bundesland, ParameterStatus } from '../parameter/parameter.ts';
import type { RegelStatisch } from '../regeln/typen.ts';

export type Lageklasse = 'A' | 'B' | 'C' | 'D';
/** Land einer Region. Die drei Fokusländer behalten ihre Kürzel aus Z6, die übrigen heißen wie in der Registry (ZL). */
export type WeltLand = 'NDS' | 'NRW' | 'HB' | Exclude<Bundesland, 'NI' | 'NW' | 'HB'>;

/** Länder ohne Baulastenverzeichnis: Bayern sichert dasselbe mit Dienstbarkeiten im Grundbuch (Fachprüfung Z25, Glossar). */
const OHNE_BAULASTEN: ReadonlySet<WeltLand> = new Set(['BY']);

export function kenntBaulasten(land: WeltLand): boolean {
  return !OHNE_BAULASTEN.has(land);
}

/** Stufe der Schätzkaskade (02 §2.2, 05 §3), auf der ein Wert gefunden wurde. */
export type KaskadenStufe = 'GEMEINDE' | 'KREIS' | 'BUND';

/** Wert mit Status und Herkunft. `quelle`: Quellen-Id des Marktwerts oder Parameter-Ids der Schätzung (mit „×“). */
export interface WeltWert {
  /** Integer, hier immer Cent je m². */
  wert: number;
  status: ParameterStatus;
  stufe: KaskadenStufe;
  quelle: string;
}

export interface RegionStatisch {
  /** Referenzregion, z. B. 'R01'. */
  id: string;
  /** ARS des ersten Gebiets der Referenzregion (5 oder 12 Stellen, wie `Spieler.regionArs`). */
  ars: string;
  name: string;
  land: WeltLand;
  lageklasse: Lageklasse;
  /** ETW-Kaufpreis je m² (Marktwert oder Schätzkaskade). */
  etwPreisCentJeM2: WeltWert;
  /** Angebotsmiete netto kalt je m² (Marktwert oder Schätzkaskade). */
  mieteCentJeM2: WeltWert;
  /** Mietpreisbremse der Referenzregion (Z8): aus den erfassten Mietrechtsregeln, `undefined` in Tests ohne Mietrecht. */
  mietpreisbremse?: Mietpreisbremse;
}

/** Regel zur Mietpreisbremse am Stichtag der Welt (`@immo/data` `mietrechtFuerGemeinde`, 02 §2.8). */
export interface Mietpreisbremse {
  /** Wie weit das Land geprüft ist: `ungeprueft` liefert keine Grenze (keine erfundene Regel). */
  abdeckung: 'erfasst' | 'keine-verordnung' | 'ungeprueft';
  /** Landes- oder Gemeinderegel greift am Stichtag. */
  gilt: boolean;
  /** Stichtag der Regel (ISO-Datum), Anzeige. */
  stand: string;
  rechtsgrundlage?: string;
}

export interface Welt {
  /** Nach `id` sortiert. */
  regionen: readonly RegionStatisch[];
  /** Regionale und kommunale Rechtsregeln (Z9, 02 §2.14); ohne Angabe gelten nur die Rückfallparameter. */
  regeln?: readonly RegelStatisch[];
  /** Bundesrechtlicher Rückfall je Thema. */
  bundesregeln?: readonly RegelStatisch[];
  /** Ereigniskatalog (Z11, 02 §2.15), nach Id sortiert; sein Inhalt steckt im Hash. */
  ereignisse?: readonly EreignisKatalogEintrag[];
  /**
   * Z19: historische Marktreihen für den Replay. Nicht im `hash` (freie Spiele behalten ihren Welt-Hash); ein Szenario mit
   * Replay hält stattdessen `meta.szenario.reihenHash`.
   */
  marktreihen?: MakroReihen;
  /**
   * Fassung der Marktwerte (ZL). Ein neues Spiel merkt sie sich in `meta.weltFassung`; die App lädt zu einem Spielstand die
   * passende Welt, damit sich Preise in einem laufenden Spiel nicht mit einem Datenpaket ändern. Nicht im `hash`.
   */
  fassung?: number;
  /** `pruefsumme(regionen)` (mit Regeln: `pruefsumme({regionen, regeln, bundesregeln})`); landet in `meta.weltHash`. */
  hash: string;
}

function pruefeWert(id: string, feld: string, w: WeltWert): void {
  if (!Number.isSafeInteger(w.wert) || w.wert <= 0) {
    throw new RangeError(`Welt ${id}: ${feld} muss eine positive ganze Zahl (Cent je m²) sein: ${w.wert}`);
  }
}

/** Baut die Welt: prüft Ids und Werte, sortiert nach `id` und berechnet den Hash. Reihenfolge der Eingabe egal. */
export function baueWelt(
  regionen: readonly RegionStatisch[],
  rechtsregeln: {
    regeln?: readonly RegelStatisch[];
    bundesregeln?: readonly RegelStatisch[];
    ereignisse?: readonly EreignisKatalogEintrag[];
  } = {},
): Welt {
  const sortiert = [...regionen].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const ids = new Set<string>();
  for (const r of sortiert) {
    if (!r.id) throw new RangeError('Welt: Region ohne Id');
    if (ids.has(r.id)) throw new RangeError(`Welt: Region ${r.id} doppelt`);
    ids.add(r.id);
    if (!/^\d{5}(\d{7})?$/.test(r.ars)) throw new RangeError(`Welt ${r.id}: ARS ungültig: ${r.ars}`);
    pruefeWert(r.id, 'etwPreisCentJeM2', r.etwPreisCentJeM2);
    pruefeWert(r.id, 'mieteCentJeM2', r.mieteCentJeM2);
  }
  const nachId = (liste: readonly RegelStatisch[] = []) =>
    [...liste].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const regeln = nachId(rechtsregeln.regeln);
  const bundesregeln = nachId(rechtsregeln.bundesregeln);
  const ereignisse = [...(rechtsregeln.ereignisse ?? [])].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  if (regeln.length === 0 && bundesregeln.length === 0 && ereignisse.length === 0)
    return { regionen: sortiert, hash: pruefsumme(sortiert) };
  // Der Katalog fließt nur ein, wenn es einen gibt: Welten ohne Katalog behalten ihren Hash (INV-22, Replay alter Stände).
  const roh =
    ereignisse.length === 0
      ? { regionen: sortiert, regeln, bundesregeln }
      : { regionen: sortiert, regeln, bundesregeln, ereignisse };
  return {
    regionen: sortiert,
    regeln,
    bundesregeln,
    ...(ereignisse.length > 0 ? { ereignisse } : {}),
    hash: pruefsumme(roh),
  };
}

/** Statische Daten einer Region; wirft bei unbekannter Id (Kern und Welt passen dann nicht zusammen). */
export function regionStatisch(welt: Welt, id: string): RegionStatisch {
  const r = welt.regionen.find((x) => x.id === id);
  if (!r) throw new RangeError(`Region ${id} ist nicht Teil der Welt`);
  return r;
}
