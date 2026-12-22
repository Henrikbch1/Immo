/** Suchparameter von Jahresbericht und Debrief. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
import { jahrAusSuche } from '../../spiel/suche.ts';

export interface JahresberichtSuche {
  jahr?: number;
}

export function jahresberichtSucheAus(s: Record<string, unknown>): JahresberichtSuche {
  return jahrAusSuche(s);
}
