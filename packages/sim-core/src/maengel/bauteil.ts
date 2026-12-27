import type { Mangel } from '../angebote/typen.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';

/** Bauteil eines Mangels. Angebote von vor ZF nennen keins: dann die Heizung beziehungsweise das Dach. */
export function bauteilZu(m: Pick<Mangel, 'code' | 'bauteil'>): BauteilTyp | undefined {
  if (m.bauteil) return m.bauteil;
  return m.code === 'GEWERK' ? 'HEIZUNG' : m.code === 'SONDERUMLAGE' ? 'DACH' : undefined;
}
