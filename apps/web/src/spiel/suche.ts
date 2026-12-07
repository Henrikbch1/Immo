/** Gemeinsame Prüfung des Suchparameters `jahr` der Jahresseiten (Abschluss, Steuern, Bericht, Rückblick). */
export function jahrAusSuche(s: Record<string, unknown>): { jahr?: number } {
  const n = Number(s.jahr);
  return Number.isInteger(n) && n > 2000 && n < 3000 ? { jahr: n } : {};
}
