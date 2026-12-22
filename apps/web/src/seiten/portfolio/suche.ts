/** Suchparameter der Portfolio-Übersicht (S-20); eigene Datei, damit der Router den Rechenkern nicht lädt. */
export const LINSEN_IDS = ['CASHFLOW', 'FINANZIERUNG', 'RISIKO', 'STEUERN', 'WERT'] as const;
export const GRUPPEN_IDS = ['KEINE', 'REGION', 'OBJEKTART', 'BANK'] as const;
export const SORT_IDS = ['objekt', 'bewertung', 'wert'] as const;
export const ANSICHT_IDS = ['tabelle', 'karten'] as const;

export interface PortfolioSuche {
  linse: (typeof LINSEN_IDS)[number];
  gruppe: (typeof GRUPPEN_IDS)[number];
  sort: (typeof SORT_IDS)[number];
  ansicht: (typeof ANSICHT_IDS)[number];
}
export type LinseId = PortfolioSuche['linse'];
export type GruppeId = PortfolioSuche['gruppe'];
export type SortId = PortfolioSuche['sort'];
export type AnsichtId = PortfolioSuche['ansicht'];

export const STANDARD_SUCHE: PortfolioSuche = {
  linse: 'CASHFLOW',
  gruppe: 'KEINE',
  sort: 'objekt',
  ansicht: 'tabelle',
};

/** Jeder Parameter fällt bei unbekanntem Wert auf den Standard zurück; Standardwerte stehen nicht in der URL. */
export function portfolioSucheAus(s: Record<string, unknown>): Partial<PortfolioSuche> {
  const gueltig = <T extends string>(ids: readonly T[], wert: unknown, sonst: T): T =>
    ids.find((id) => id === wert) ?? sonst;
  const p: PortfolioSuche = {
    linse: gueltig(LINSEN_IDS, s.linse, STANDARD_SUCHE.linse),
    gruppe: gueltig(GRUPPEN_IDS, s.gruppe, STANDARD_SUCHE.gruppe),
    sort: gueltig(SORT_IDS, s.sort, STANDARD_SUCHE.sort),
    ansicht: gueltig(ANSICHT_IDS, s.ansicht, STANDARD_SUCHE.ansicht),
  };
  const aus: Partial<PortfolioSuche> = {};
  if (p.linse !== STANDARD_SUCHE.linse) aus.linse = p.linse;
  if (p.gruppe !== STANDARD_SUCHE.gruppe) aus.gruppe = p.gruppe;
  if (p.sort !== STANDARD_SUCHE.sort) aus.sort = p.sort;
  if (p.ansicht !== STANDARD_SUCHE.ansicht) aus.ansicht = p.ansicht;
  return aus;
}
