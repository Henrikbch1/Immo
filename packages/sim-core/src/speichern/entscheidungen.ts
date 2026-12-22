/** Offene Entscheidungen. Eigene Datei, damit der Rahmen der App sie zählen kann, ohne den Rechenkern zu laden (P-03). */
import type { Nachricht, Spielstand } from './spielstand.ts';

/** Offene Nachrichten, die „Weiter“ anhalten (02 §1.5 Stoppbedingungen). */
export function offeneEntscheidungen(stand: Spielstand): Nachricht[] {
  return Object.keys(stand.posteingang)
    .sort()
    .map((id) => stand.posteingang[id] as Nachricht)
    .filter((n) => n.stoppt && n.status === 'OFFEN');
}
