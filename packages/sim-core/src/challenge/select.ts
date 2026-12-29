/** Auswahl für Oberfläche und Vergleich (Z21 T7): deine Entscheidungen seit dem Start der Challenge. */
import type { Befehl, BefehlTyp } from '../befehle/befehle.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

/** Befehle, die im Vergleich nicht als Entscheidung zählen (lesen, einstellen, notieren). */
const NICHT_ENTSCHEIDUNG: ReadonlySet<BefehlTyp> = new Set<BefehlTyp>([
  'nachrichtLesen',
  'hilfestufeSetzen',
  'monatsberichtSetzen',
  'reserveSchwelleSetzen',
  'merken',
  'entmerken',
  'merkNotiz',
  'suchauftragAnlegen',
  'suchauftragAendern',
  'suchauftragLoeschen',
  'tagebuchNotiz',
  'zielSetzen',
  'zielAendern',
  'debriefPausieren',
  'debriefUeberspringen',
]);

/** Entscheidungen ab dem Start der Challenge, in Reihenfolge; ohne Challenge leer. */
export function challengeEntscheidungen(s: Pick<Spielstand, 'meta' | 'befehlslog'>): Befehl[] {
  const lauf = s.meta.challenge;
  if (!lauf) return [];
  return s.befehlslog.slice(lauf.befehleAb).filter((b) => !NICHT_ENTSCHEIDUNG.has(b.typ));
}
