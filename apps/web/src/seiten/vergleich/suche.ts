/** Suchparameter des Vergleichs (S-15). Eigene Datei ohne Rechenkern für den Router (P-03). */
export const VERGLEICH_MAX = 4;

export interface VergleichSuche {
  /** Angebots-Ids mit Komma getrennt, höchstens vier. */
  ids?: string | undefined;
  nurUnterschiede?: true | undefined;
}

const ID = /^[A-Z]-[\w-]{1,40}$/;

export function idsAus(suche: VergleichSuche): string[] {
  return [...new Set((suche.ids ?? '').split(',').filter((x) => ID.test(x)))].slice(0, VERGLEICH_MAX);
}

export const mitIds = (ids: readonly string[]): VergleichSuche =>
  ids.length > 0 ? { ids: ids.join(',') } : {};

export function vergleichSucheAus(roh: Record<string, unknown>): VergleichSuche {
  const s = mitIds(idsAus({ ids: typeof roh.ids === 'string' ? roh.ids : '' }));
  if (roh.nurUnterschiede === true || roh.nurUnterschiede === 'true') s.nurUnterschiede = true;
  return s;
}
