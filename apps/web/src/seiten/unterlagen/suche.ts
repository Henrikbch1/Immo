/** Suchparameter der Unterlagen. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */

export interface UnterlagenSuche {
  /** Offenes Dokument in kleinen Buchstaben, zum Beispiel `protokoll`. Ohne: der Stapel. */
  dokument?: string;
}

export function unterlagenSucheAus(s: Record<string, unknown>): UnterlagenSuche {
  return typeof s.dokument === 'string' && /^[a-z_]{3,30}$/.test(s.dokument) ? { dokument: s.dokument } : {};
}

export const inAdresse = (art: string): string => art.toLowerCase();
