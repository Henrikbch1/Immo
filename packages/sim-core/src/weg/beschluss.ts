/** Platzhalter bis T5: Befehl `wegAbstimmen`. */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

export function wegFehler(_s: Spielstand, _b: Extract<Befehl, { typ: 'wegAbstimmen' }>): Fehler | null {
  return null;
}
export function wendeWegBefehlAn(s: Spielstand, _b: Extract<Befehl, { typ: 'wegAbstimmen' }>): Spielstand {
  return s;
}
