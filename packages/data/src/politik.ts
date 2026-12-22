/**
 * Politik-Ereignisse historischer Szenarien (02 §2.14, Z19 T4): die tatsächliche Abfolge als Daten mit Quelle. Jede
 * Phase nennt, was in diesem Monat geschah; eine Ankündigung behauptet nie einen Beschluss.
 */
import historisch from '../politik/historisch.json' with { type: 'json' };
import type { Politik } from './politikPruefung.ts';

/** Das Schema (`politikPruefung.ts`) prüfen die Tests, nicht jeder Start (P-03). */
export const POLITIK: readonly Politik[] = historisch as Politik[];

export function politikPerId(id: string): Politik | undefined {
  return POLITIK.find((p) => p.id === id);
}
