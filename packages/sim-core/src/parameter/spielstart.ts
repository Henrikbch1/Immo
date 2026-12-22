/**
 * Startmonat des freien Spiels. Eigene Datei neben der Registry (`parameter.ts` nimmt die Werte auf): Der Startbildschirm
 * zeigt den Monat, bevor der Rechenkern geladen ist, und soll dafür nicht alle Parameter mitladen (P-03).
 */
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { Parameter } from './parameter.ts';

export const SPIELSTART_PARAMETER = {
  'spiel.start.jahr': {
    id: 'spiel.start.jahr',
    titel: 'Startjahr des freien Spiels',
    wert: 2026,
    einheit: 'jahre',
    status: 'DESIGN',
    quelle: '02 §1.1 (Nov. 2026 = Monat 322)',
    stand: '2026-11-29',
  },
  'spiel.start.monat': {
    id: 'spiel.start.monat',
    titel: 'Startmonat des freien Spiels (Kalendermonat)',
    wert: 11,
    einheit: 'monate',
    status: 'DESIGN',
    quelle: '02 §1.1 (Nov. 2026 = Monat 322)',
    stand: '2026-11-29',
  },
} satisfies Record<string, Parameter>;

/** Startmonat des freien Spiels (Nov. 2026 = 322). */
export function startMonat(): MonthIndex {
  return monthIndex(
    SPIELSTART_PARAMETER['spiel.start.jahr'].wert,
    SPIELSTART_PARAMETER['spiel.start.monat'].wert,
  );
}
