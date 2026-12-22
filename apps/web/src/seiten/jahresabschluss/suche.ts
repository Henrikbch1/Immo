/** Suchparameter des Jahresabschlusses. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
import { jahrAusSuche } from '../../spiel/suche.ts';

export interface JahresabschlussSuche {
  jahr?: number;
}

export function jahresabschlussSucheAus(s: Record<string, unknown>): JahresabschlussSuche {
  return jahrAusSuche(s);
}
