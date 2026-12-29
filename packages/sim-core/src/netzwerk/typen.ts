/**
 * Netzwerk (02 §2.7, 01 §6): Kontakte zu Bankberatern, Maklern und Handwerkern mit einer Beziehung von 0 bis 100. Der Zustand
 * entsteht erst mit dem ersten `netzwerkPflegen`; Spiele ohne Netzwerk haben kein Feld und behalten ihren Hash.
 * Die Beziehung wirkt nur auf Hinweise und Handwerkerpreise, nie auf Haushaltsrechnung oder Kreditprüfung (INV-14).
 */
import type { MonthIndex } from '../kern/kalender.ts';

export const KONTAKT_ROLLEN = ['MAKLER', 'BANKBERATER', 'HANDWERKER'] as const;
export type KontaktRolle = (typeof KONTAKT_ROLLEN)[number];

export interface Kontakt {
  /** 0 bis 100. */
  beziehung: number;
  /** Monat des letzten Gesprächs oder Geschäfts; daran hängt der Verfall. */
  letzterKontakt: MonthIndex;
  /** Monat des letzten Treffens (`netzwerkPflegen`); daran hängt die Pause bis zum nächsten. */
  letztesTreffen: MonthIndex;
  /** Gemeinsame Geschäfte bisher (wächst nur). */
  geschaefte: number;
  /**
   * Im Spielstand gezählte Geschäfte beim letzten Abgleich (`zaehleGeschaefte`), damit keines doppelt zählt. Verschwinden
   * Aufträge mit einem verkauften Objekt, sinkt die Zahl mit; bis zum Monatsende kann sie dadurch unter 0 liegen.
   */
  gezaehlt: number;
}

export interface NetzwerkZustand {
  /** Schlüssel: `kontaktId(rolle, bezug)`. */
  kontakte: Record<string, Kontakt>;
}

/** Kontakt-Id: `MAKLER-R01`, `HANDWERKER-R01` (Region) oder `BANKBERATER-B1` (Bank). */
export function kontaktId(rolle: KontaktRolle, bezug: string): string {
  return `${rolle}-${bezug}`;
}

/** Rolle und Bezug (Region oder Bank) einer Kontakt-Id; null, wenn sie keine ist. */
export function teileKontaktId(id: string): { rolle: KontaktRolle; bezug: string } | null {
  const i = id.indexOf('-');
  const rolle = KONTAKT_ROLLEN.find((r) => r === id.slice(0, Math.max(0, i)));
  const bezug = id.slice(i + 1);
  return rolle && bezug ? { rolle, bezug } : null;
}
