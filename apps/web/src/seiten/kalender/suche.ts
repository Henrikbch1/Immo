/** Suchparameter des Kalenders. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
import type { FristArt } from '@immo/sim-core';

export interface KalenderSuche {
  art?: FristArt;
  objekt?: string;
}

/** Als Objekt, damit der Typ eine vergessene Art meldet; die Texte dazu stehen in `texte.ts`. */
const ARTEN: Readonly<Record<FristArt, true>> = {
  ABRECHNUNG: true,
  WEG: true,
  MIETE: true,
  DARLEHEN: true,
  STEUER: true,
  REGEL: true,
};

export function kalenderSucheAus(s: Record<string, unknown>): KalenderSuche {
  return {
    ...(typeof s.art === 'string' && Object.hasOwn(ARTEN, s.art) ? { art: s.art as FristArt } : {}),
    ...(typeof s.objekt === 'string' && s.objekt !== '' ? { objekt: s.objekt } : {}),
  };
}
