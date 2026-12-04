import type { Stuetzstelle } from './reihen.ts';

function monate(s: { jahr: number; monat: number }): number {
  return s.jahr * 12 + (s.monat - 1);
}

/**
 * Linear interpolierter Wert in Basispunkten zum Monat (jahr, monat). Außerhalb der Stützstellen gilt der
 * nächstgelegene Randwert. Gerundet wird einmal am Ende (ADR 0003).
 */
export function interpoliereBp(reihe: readonly Stuetzstelle[], jahr: number, monat: number): number {
  const erste = reihe[0];
  const letzte = reihe[reihe.length - 1];
  if (!erste || !letzte) throw new Error('Leere Reihe');
  const t = monate({ jahr, monat });
  if (t <= monate(erste)) return erste.bp;
  if (t >= monate(letzte)) return letzte.bp;
  for (let i = 1; i < reihe.length; i++) {
    const b = reihe[i] as Stuetzstelle;
    const a = reihe[i - 1] as Stuetzstelle;
    if (t <= monate(b)) {
      const spanne = monate(b) - monate(a);
      return Math.round(a.bp + ((b.bp - a.bp) * (t - monate(a))) / spanne);
    }
  }
  return letzte.bp;
}
