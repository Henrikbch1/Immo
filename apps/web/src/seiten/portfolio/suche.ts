/** Suchparameter der Portfolio-Übersicht (S-20); eigene Datei, damit der Router den Rechenkern nicht lädt. */
import { z } from 'zod';

export const LINSEN_IDS = ['CASHFLOW', 'FINANZIERUNG', 'RISIKO', 'STEUERN', 'WERT'] as const;
export const GRUPPEN_IDS = ['KEINE', 'REGION', 'OBJEKTART', 'BANK'] as const;
export const SORT_IDS = ['objekt', 'bewertung', 'wert'] as const;
export const ANSICHT_IDS = ['tabelle', 'karten'] as const;

/** Jeder Parameter fällt bei unbekanntem Wert auf den Standard zurück; Standardwerte stehen nicht in der URL. */
export const portfolioSucheSchema = z.object({
  linse: z.enum(LINSEN_IDS).catch('CASHFLOW'),
  gruppe: z.enum(GRUPPEN_IDS).catch('KEINE'),
  sort: z.enum(SORT_IDS).catch('objekt'),
  ansicht: z.enum(ANSICHT_IDS).catch('tabelle'),
});

export type PortfolioSuche = z.infer<typeof portfolioSucheSchema>;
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

export function portfolioSucheAus(s: Record<string, unknown>): Partial<PortfolioSuche> {
  const p = portfolioSucheSchema.parse(s);
  const aus: Partial<PortfolioSuche> = {};
  if (p.linse !== STANDARD_SUCHE.linse) aus.linse = p.linse;
  if (p.gruppe !== STANDARD_SUCHE.gruppe) aus.gruppe = p.gruppe;
  if (p.sort !== STANDARD_SUCHE.sort) aus.sort = p.sort;
  if (p.ansicht !== STANDARD_SUCHE.ansicht) aus.ansicht = p.ansicht;
  return aus;
}
