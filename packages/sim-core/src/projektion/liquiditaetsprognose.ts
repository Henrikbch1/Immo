/**
 * Liquiditätsprognose für S-27 (02 §2.18): das Girokonto der nächsten Monate als Band mit den bekannten Zahlungen (Raten,
 * Hausgeld, Zinsbindungsende) und dem Marktrisiko über mehrere abgeleitete Pfade. Pessimistisch und optimistisch sind das 10.
 * und 90. Perzentil. Ohne Annahmen, hash-neutral, ohne Wissen über das echte Spiel (INV-37).
 */
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { stresstest } from './stresstest.ts';

export interface Liquiditaetsprognose {
  monate: MonthIndex[];
  pessimistischCent: number[];
  realistischCent: number[];
  optimistischCent: number[];
  reserveCent: number;
  /** Erster Monat, in dem das pessimistische Band unter der Reserve liegt. */
  reserveUnterschrittenAb?: MonthIndex;
}

export const PROGNOSE_MONATE = 12;
export const PROGNOSE_PFADE = 9;

export function liquiditaetsprognose(
  s: Spielstand,
  welt: Welt | null,
  monate: number = PROGNOSE_MONATE,
  pfade: number = PROGNOSE_PFADE,
): Liquiditaetsprognose {
  const r = stresstest(s, welt, [], pfade, monate);
  return {
    monate: r.monate,
    pessimistischCent: r.konto.map((b) => b.p10),
    realistischCent: r.konto.map((b) => b.p50),
    optimistischCent: r.konto.map((b) => b.p90),
    reserveCent: s.einstellungen.reserveSchwelleCent,
    ...(r.reserveUnterschrittenAb !== undefined
      ? { reserveUnterschrittenAb: r.reserveUnterschrittenAb }
      : {}),
  };
}
