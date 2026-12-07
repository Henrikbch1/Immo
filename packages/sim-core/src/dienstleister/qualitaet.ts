/** Wirkung der Dienstleister-Qualität auf Fehlerraten (ohne Abhängigkeit von den Engines, damit keine Importschleife entsteht). */
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { delegationOrNull, istUebernommen } from '../spieler/delegation.ts';

const EINS = 10_000;

/** Minderung der Fehlerrate durch die Qualität (bp), 0 bis `dienstleister.fehler.minderungMax`. */
export function qualitaetsMinderungBp(qualitaetBp: number): number {
  const q = Math.max(0, Math.min(EINS, qualitaetBp));
  return roundHalfAwayFromZero((q * pw('dienstleister.fehler.minderungMax')) / EINS);
}

/** Qualität, die für die Betriebskostenabrechnung eines Objekts gilt (nur wenn der Dienstleister sie übernimmt). */
export function nkaQualitaetBp(s: Pick<Spielstand, 'zeit'>, objektId: string): number | undefined {
  const d = delegationOrNull(s, objektId);
  return istUebernommen(d, 'NKA') ? d?.qualitaetBp : undefined;
}
