/**
 * Mietpreisbremse beim Inserat und bei Staffeln (02 §2.8, INV-27, Z9). Die Grenze selbst liefert `mietgrenze` (Regel
 * aus dem Auflöser, Ausnahmen Neubau, Vormiete, erste Vermietung nach umfassender Modernisierung). Hier die Prüfung einer
 * Staffelmiete (jede Stufe muss die Grenze einhalten) und die Begründung für die Anzeige.
 */
import type { Cents } from '../kern/geld.ts';
import type { Mietgrenze } from './typen.ts';

export interface StaffelPruefung {
  /** Je Stufe: Kaltmiete, ob sie über der Grenze liegt. */
  stufen: Array<{ index: number; kaltmieteCent: Cents; ueberGrenze: boolean }>;
  /** Mindestens eine Stufe liegt über der Grenze. */
  verstoss: boolean;
}

/** Jede Staffelstufe wird gegen die Grenze geprüft (§ 557a BGB mit Mietpreisbremse); ohne Grenze ist keine Stufe zu hoch. */
export function pruefeStaffel(
  grenze: Pick<Mietgrenze, 'grenzeCent'>,
  stufenCent: readonly Cents[],
): StaffelPruefung {
  const stufen = stufenCent.map((kaltmieteCent, index) => ({
    index,
    kaltmieteCent,
    ueberGrenze: grenze.grenzeCent !== null && kaltmieteCent > grenze.grenzeCent,
  }));
  return { stufen, verstoss: stufen.some((x) => x.ueberGrenze) };
}

/** Warum greift die Bremse nicht oder wie ist die Grenze entstanden? Code für die Oberfläche. */
export function grenzBegruendung(
  g: Pick<Mietgrenze, 'regel' | 'ausnahme'>,
):
  | 'UNGEPRUEFT'
  | 'KEINE_BREMSE'
  | 'NEUBAU'
  | 'MODERNISIERUNG'
  | 'VORMIETE'
  | 'VERGLEICHSMIETE_PLUS_ZUSCHLAG' {
  if (g.regel === 'UNGEPRUEFT') return 'UNGEPRUEFT';
  if (g.ausnahme) return g.ausnahme;
  return g.regel === 'KEINE' ? 'KEINE_BREMSE' : 'VERGLEICHSMIETE_PLUS_ZUSCHLAG';
}
