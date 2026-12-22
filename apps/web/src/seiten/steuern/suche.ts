/** Suchparameter der Steuerseite. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
import { jahrAusSuche } from '../../spiel/suche.ts';

export interface SteuernSuche {
  jahr?: number;
  objekt?: string;
}

export function steuernSucheAus(s: Record<string, unknown>): SteuernSuche {
  return {
    ...jahrAusSuche(s),
    ...(typeof s.objekt === 'string' && /^[\w-]{1,32}$/.test(s.objekt) ? { objekt: s.objekt } : {}),
  };
}
