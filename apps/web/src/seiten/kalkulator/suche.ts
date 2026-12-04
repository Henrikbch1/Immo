/** Suchparameter der Route `/rechner/kalkulator`: Spiel-Id und Angebots-Id, beide optional. */
export interface KalkulatorSuche {
  spiel?: string;
  angebot?: string;
}

/** Eigene Validierung ohne zusätzliche Abhängigkeit: nur nicht leere Texte bleiben erhalten. */
export function kalkulatorSucheAus(s: Record<string, unknown>): KalkulatorSuche {
  const text = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v : undefined);
  const spiel = text(s.spiel);
  const angebot = text(s.angebot);
  return { ...(spiel ? { spiel } : {}), ...(angebot ? { angebot } : {}) };
}
