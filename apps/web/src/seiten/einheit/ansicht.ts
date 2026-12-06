/** Einheit-Seite (S-22): Vertrag, Mieter und Zustand einer vermieteten Einheit, rein aus dem Spielstand. */
import type { MonthIndex, Spielstand } from '@immo/sim-core';

export interface EinheitSicht {
  einheitId: string;
  objektId: string;
  mvId: string | null;
  kaltmieteCent: number | null;
  vertragsart: string | null;
  beginn: MonthIndex | null;
  letzteErhoehung: MonthIndex | null;
  rueckstandCent: number;
  vormerkung: 'VORGEMERKT' | 'ZUGESTIMMT' | 'ABGELEHNT' | 'KLAGE' | null;
}

const ART_TEXT: Readonly<Record<string, string>> = {
  STANDARD: 'Standardmietvertrag',
  INDEX: 'Indexmiete',
  STAFFEL: 'Staffelmiete',
};

export function einheitSicht(s: Spielstand, einheitId: string): EinheitSicht | null {
  const e = s.einheiten[einheitId];
  if (!e) return null;
  const mv = e.mvId ? s.mietvertraege[e.mvId] : undefined;
  return {
    einheitId,
    objektId: e.objektId,
    mvId: mv?.id ?? null,
    kaltmieteCent: mv?.kaltmieteCent ?? null,
    vertragsart: mv ? (ART_TEXT[mv.art] ?? mv.art) : null,
    beginn: mv?.beginn ?? null,
    letzteErhoehung: mv?.letzteErhoehung ?? null,
    rueckstandCent: mv?.rueckstandCent ?? 0,
    vormerkung: mv?.vormerkung?.stand ?? null,
  };
}
