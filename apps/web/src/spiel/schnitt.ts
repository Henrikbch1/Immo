/** Wirkung des Grundrisses auf die Vermietung in Worten (Z28 T6), gleich in Exposé, Objekt und Inserat. */
import { type Schnitt, schnittMieteBp, schnittNachfrageBp } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';

export const SCHNITT_URTEIL: Readonly<Record<Schnitt['urteil'], string>> = {
  GUT: 'gut',
  MITTEL: 'brauchbar',
  SCHWACH: 'schwierig',
};

const prozent = (bp: number) => formatProzentAusBp(Math.round(Math.abs(bp) / 100) * 100, 0);

/** „Er bringt rund 8 % mehr Bewerber als ein durchschnittlicher Grundriss (geschätzt).“ */
export function schnittWirkung(punkte: number): string {
  const bp = schnittNachfrageBp(punkte);
  if (Math.abs(bp) < 100) return 'Er bringt etwa so viele Bewerber wie ein durchschnittlicher (geschätzt).';
  return `Er bringt rund ${prozent(bp)} ${bp > 0 ? 'mehr' : 'weniger'} Bewerber als ein durchschnittlicher (geschätzt).`;
}

/** Was das für die Miete heißt; `null`, wenn es weniger als ein Prozent ausmacht. */
export function schnittMiete(punkte: number): string | null {
  const bp = schnittMieteBp(punkte);
  if (Math.abs(bp) < 100) return null;
  return bp > 0
    ? `Bei ${prozent(bp)} mehr Miete kämen noch so viele wie sonst zur Vergleichsmiete.`
    : `Damit so viele kommen wie sonst zur Vergleichsmiete, müsste die Miete ${prozent(bp)} niedriger liegen.`;
}
