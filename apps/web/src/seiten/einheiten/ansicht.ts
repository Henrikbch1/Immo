/**
 * Einheiten und Mieter (S-39, portfolioweit) und Objekt-Reiter (S-21): eine Ansicht für beide. Ob eine Erhöhung jetzt
 * möglich ist, entscheidet `pruefeErhoehung` wie im Assistenten (AK-S39-1), nicht eine eigene Regel.
 */
import {
  type EinheitZeile,
  einheitenZeilen,
  type MonthIndex,
  objektDetail,
  pruefeErhoehung,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';

import type { EinheitenFilter } from './filter.ts';

export { type EinheitenFilter, FILTER } from './filter.ts';

export interface Erhoehung {
  /** Ein Weg ist im laufenden Monat zulässig (Assistent bietet die Erhöhung an). */
  jetzt: boolean;
  /** Frühester Versandmonat, wenn nur eine Sperrfrist im Weg steht; sonst `null`. */
  ab: MonthIndex | null;
  /** Differenz Vergleichsmiete minus Kaltmiete (Potenzial, Vergleichsmiete geschätzt). */
  potenzialCent: number | null;
}

export interface Zeile extends EinheitZeile {
  erhoehung: Erhoehung;
}

const LEER = new Set(['LEER_HERRICHTUNG', 'INSERIERT', 'AUSWAHL']);

function erhoehungFuer(s: Spielstand, welt: Welt, z: EinheitZeile): Erhoehung {
  const potenzialCent = z.kaltmieteCent !== null ? z.grenze.vergleichsmieteCent - z.kaltmieteCent : null;
  if (z.mvId === null || z.status !== 'AKTIV') return { jetzt: false, ab: null, potenzialCent };
  const p = pruefeErhoehung(s, welt, z.mvId, s.uhr.monat);
  if (p.wege.some((w) => w.zulaessig)) return { jetzt: true, ab: s.uhr.monat, potenzialCent };
  const sperre = p.wege.find((w) => w.grund === 'SPERRFRIST');
  const ab =
    sperre?.weg === 'INDEX_557B' ? (p.index?.fruehesterVersand ?? null) : sperre ? p.fruehesterVersand : null;
  return { jetzt: false, ab, potenzialCent };
}

/** Zeilen mit Erhöhungsangaben: ganzer Bestand oder ein Objekt. */
export function zeilen(s: Spielstand, welt: Welt, objektId?: string): Zeile[] {
  const basis = objektId ? objektDetail(s, welt, objektId).einheiten : einheitenZeilen(s, welt);
  return basis.map((z) => ({ ...z, erhoehung: erhoehungFuer(s, welt, z) }));
}

export function passt(z: Zeile, f: EinheitenFilter): boolean {
  if (f === 'erhoehung') return z.erhoehung.jetzt;
  if (f === 'rueckstand') return z.rueckstandCent > 0;
  if (f === 'leer') return LEER.has(z.status);
  return true;
}

/** Anzahl je Filter für die Beschriftung der Schnellfilter. */
export function zaehle(z: readonly Zeile[]): Record<EinheitenFilter, number> {
  return {
    alle: z.length,
    erhoehung: z.filter((x) => passt(x, 'erhoehung')).length,
    rueckstand: z.filter((x) => passt(x, 'rueckstand')).length,
    leer: z.filter((x) => passt(x, 'leer')).length,
  };
}
