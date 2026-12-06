import { type MonthIndex, monthIndex } from '@immo/sim-core';

/** Suchparameter der Berichtsseite: der Monat als `JJJJ-MM` (Deep-Link ins Archiv, 03 S-07). */
export interface BerichtSuche {
  monat?: string;
}

const MONAT = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function berichtSucheAus(s: Record<string, unknown>): BerichtSuche {
  const m = typeof s.monat === 'string' ? s.monat : '';
  return MONAT.test(m) ? { monat: m } : {};
}

export function monatAusSchluessel(k: string | undefined): MonthIndex | null {
  const treffer = k ? MONAT.exec(k) : null;
  return treffer ? monthIndex(Number(treffer[1]), Number(treffer[2])) : null;
}
