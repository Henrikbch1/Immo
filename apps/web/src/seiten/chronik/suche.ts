/** Suchparameter der Chronik. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
export type ChronikTyp = 'ENTSCHEIDUNG' | 'EREIGNIS' | 'STATUS' | 'BUCHUNG';
export const CHRONIK_TYPEN: readonly ChronikTyp[] = ['ENTSCHEIDUNG', 'EREIGNIS', 'STATUS', 'BUCHUNG'];

export interface ChronikSuche {
  typ?: ChronikTyp;
  objekt?: string;
  /** Jahre, einschließlich. */
  von?: number;
  bis?: number;
  suche?: string;
}

export function chronikSucheAus(s: Record<string, unknown>): ChronikSuche {
  const jahr = (x: unknown): number | undefined =>
    typeof x === 'number' && Number.isInteger(x) && x >= 1900 && x <= 2200
      ? x
      : typeof x === 'string' && /^\d{4}$/.test(x)
        ? Number(x)
        : undefined;
  const typ = CHRONIK_TYPEN.find((t) => t === s.typ);
  const von = jahr(s.von);
  const bis = jahr(s.bis);
  return {
    ...(typ ? { typ } : {}),
    ...(typeof s.objekt === 'string' && s.objekt ? { objekt: s.objekt } : {}),
    ...(von !== undefined ? { von } : {}),
    ...(bis !== undefined ? { bis } : {}),
    ...(typeof s.suche === 'string' && s.suche.trim() ? { suche: s.suche.trim() } : {}),
  };
}
