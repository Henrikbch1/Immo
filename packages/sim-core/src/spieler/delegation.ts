/**
 * Delegation (02 §2.7, Recherche 12 §8.3): Rollen, Aufgaben laut Delegationsmatrix und der Vertrag je Objekt.
 * Die Matrix trennt Hausverwaltung und Mietverwaltung nicht; die Abstufung der Aufgaben ist DESIGN.
 * Reine Typen und Tabellen, Wirkung in `zeitbudget.ts` (AP) und `dienstleister/` (Kosten, Fehlerrate).
 */
import type { MonthIndex } from '../kern/kalender.ts';

export const ROLLEN = ['HAUSVERWALTUNG', 'MIETVERWALTUNG', 'SEV', 'WEG_VERWALTER'] as const;
export type Rolle = (typeof ROLLEN)[number];

/** Rollen, die du für ein Objekt beauftragen kannst (der WEG-Verwalter ist der der Gemeinschaft, im Hausgeld enthalten). */
export const WAEHLBARE_ROLLEN: readonly Rolle[] = ['HAUSVERWALTUNG', 'MIETVERWALTUNG', 'SEV'];

export const AUFGABEN = ['MIETBUCHUNG', 'NKA', 'HAUSORDNUNG', 'RUECKLAGE', 'MAHNWESEN'] as const;
export type Aufgabe = (typeof AUFGABEN)[number];

/** Aufgaben je Rolle: Hausverwaltung laut Matrix 12 §8.3, SEV aus der Praxis-Zuordnung der Matrix abgeleitet, die Abstufung der Mietverwaltung ist DESIGN (Steuerinfos und Mietoptimierung bleiben bei dir). */
const UEBERNOMMEN: Readonly<Record<Rolle, readonly Aufgabe[]>> = {
  HAUSVERWALTUNG: ['MIETBUCHUNG', 'NKA', 'HAUSORDNUNG', 'RUECKLAGE', 'MAHNWESEN'],
  MIETVERWALTUNG: ['MIETBUCHUNG', 'NKA', 'HAUSORDNUNG', 'MAHNWESEN'],
  SEV: ['MIETBUCHUNG', 'NKA', 'MAHNWESEN'],
  WEG_VERWALTER: ['NKA', 'HAUSORDNUNG', 'RUECKLAGE'],
};

export function uebernommeneAufgaben(rolle: Rolle): readonly Aufgabe[] {
  return UEBERNOMMEN[rolle];
}

/** Vertrag mit einem Dienstleister für ein Objekt. `qualitaetBp` bestimmt die Fehlerrate (höher = weniger Fehler). */
export interface Delegation {
  rolle: Rolle;
  qualitaetBp: number;
  beginn: MonthIndex;
  /** Letzter Vertragsmonat; ohne Angabe läuft der Vertrag bis zur Kündigung. */
  vertragBis?: MonthIndex;
}

export function delegationOrNull(
  s: { zeit: { delegiert: Record<string, Delegation> } },
  objektId: string,
): Delegation | undefined {
  return Object.hasOwn(s.zeit.delegiert, objektId) ? s.zeit.delegiert[objektId] : undefined;
}

export function istUebernommen(d: Delegation | undefined, aufgabe: Aufgabe): boolean {
  return d !== undefined && UEBERNOMMEN[d.rolle].includes(aufgabe);
}
