/** Suchparameter der Bankseite. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */

export const THEMEN = ['betrag', 'ziel', 'dispo'] as const;
/** Themen des Bankgesprächs: Wie viel geht, was müsste sich ändern, Dispo kündigen. */
export type Thema = (typeof THEMEN)[number];

export interface BankSuche {
  thema?: Thema;
}

export function bankSucheAus(s: Record<string, unknown>): BankSuche {
  const thema = THEMEN.find((t) => t === s.thema);
  return thema && thema !== 'betrag' ? { thema } : {};
}
