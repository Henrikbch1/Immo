/**
 * Hausgeld und seine Übersetzung (02 §2.10): umlagefähige Betriebskosten, nicht umlagefähige Kosten (Verwaltung,
 * Reparaturen, Kontoführung) und Zuführung zur Rücklage. Die drei Positionen ergeben genau das Hausgeld, jede
 * Position steht genau einmal; die Rücklage ist nie umlagefähig.
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';

const EINS = 10_000;

export function hausgeldAufteilung(
  hausgeldCent: Cents,
): Record<'UMLAGEF' | 'NICHT_UMLAGEF' | 'RUECKLAGE', Cents> {
  const umlagef = roundHalfAwayFromZero((hausgeldCent * pw('weg.umlagequote')) / EINS);
  const ruecklage = roundHalfAwayFromZero((hausgeldCent * pw('weg.ruecklage.anteil')) / EINS);
  return {
    UMLAGEF: cents(umlagef),
    RUECKLAGE: cents(ruecklage),
    NICHT_UMLAGEF: cents(hausgeldCent - umlagef - ruecklage),
  };
}
