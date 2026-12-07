/** Auswertung strukturierter Bedingungen (02 §2.15). Kein `eval`, keine Texte: nur die sechs Operatoren. */
import type { Bedingung, Feldwert } from './typen.ts';

export type FeldLeser = (pfad: string) => Feldwert | undefined;

export function wertBedingung(b: Bedingung | undefined, feld: FeldLeser): boolean {
  if (!b) return true;
  switch (b.op) {
    case 'gleich':
      return feld(b.feld) === b.wert;
    case 'mindestens': {
      const w = feld(b.feld);
      return typeof w === 'number' && w >= b.wert;
    }
    case 'hoechstens': {
      const w = feld(b.feld);
      return typeof w === 'number' && w <= b.wert;
    }
    case 'und':
      return b.teile.every((t) => wertBedingung(t, feld));
    case 'oder':
      return b.teile.some((t) => wertBedingung(t, feld));
    case 'nicht':
      return !wertBedingung(b.teil, feld);
  }
}
