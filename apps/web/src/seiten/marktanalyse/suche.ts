/** Suchparameter der Marktanalyse. Eigene Datei ohne Rechenkern für den Router (P-03). */
export const ANALYSE_SPALTEN = ['name', 'anzahl', 'preis', 'miete', 'rendite', 'dauer', 'gesenkt'] as const;
export type AnalyseSpalte = (typeof ANALYSE_SPALTEN)[number];

export interface AnalyseSuche {
  /** Kürzel eines Landes, z. B. `BY`; ohne Angabe ganz Deutschland. */
  land?: string | undefined;
  /** Spalte, nach der sortiert ist; ohne Angabe die Rendite. */
  sort?: AnalyseSpalte | undefined;
  /** Umgekehrte Richtung der Spalte. */
  um?: true | undefined;
}

export function analyseSucheAus(roh: Record<string, unknown>): AnalyseSuche {
  const s: AnalyseSuche = {};
  if (typeof roh.land === 'string' && /^[A-Z]{2,3}$/.test(roh.land)) s.land = roh.land;
  const sort = ANALYSE_SPALTEN.find((x) => x === roh.sort);
  if (sort && sort !== 'rendite') s.sort = sort;
  if (roh.um === true || roh.um === 'true') s.um = true;
  return s;
}
