/** Suchparameter der Finanzierungsanfrage. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */

export const MAX_DARLEHEN_EURO = 100_000_000;

export type SchrittNr = 1 | 2 | 3 | 4;

/** Suchparameter der Route `finanzen/anfrage`: Kauf und Schritt stehen in der URL (Deep-Link). */
export interface AnfrageSuche {
  deal?: string;
  schritt?: SchrittNr;
  /** Darlehensbetrag in vollen Euro als Vorbelegung (aus einem Hebel der Bank). */
  darlehen?: number;
}

export function anfrageSucheAus(s: Record<string, unknown>): AnfrageSuche {
  const deal = typeof s.deal === 'string' && /^D\d+$/.test(s.deal) ? s.deal : undefined;
  const n = Number(s.schritt);
  const schritt = n === 1 || n === 2 || n === 3 || n === 4 ? n : undefined;
  const d = Number(s.darlehen);
  const darlehen = Number.isInteger(d) && d >= 1 && d <= MAX_DARLEHEN_EURO ? d : undefined;
  return { ...(deal ? { deal } : {}), ...(schritt ? { schritt } : {}), ...(darlehen ? { darlehen } : {}) };
}
