/** Gemeinsame Prüfung des Suchparameters `jahr` der Jahresseiten (Abschluss, Steuern, Bericht, Rückblick). */
export function jahrAusSuche(s: Record<string, unknown>): { jahr?: number } {
  const n = Number(s.jahr);
  return Number.isInteger(n) && n > 2000 && n < 3000 ? { jahr: n } : {};
}

/** Reiter des Posteingangs. */
export type PostFilter = 'offen' | 'info' | 'erledigt' | 'verpasst';
export const POST_FILTER: readonly PostFilter[] = ['offen', 'info', 'erledigt', 'verpasst'];

/** Suchparameter `filter` prüfen (unbekannte Werte fallen weg). */
export function postFilterAusSuche(wert: unknown): PostFilter | undefined {
  return POST_FILTER.find((f) => f === wert);
}
