/**
 * Ansichtsmodell des Szenario-Labors (03 S-32): macht aus dem Stresstest-Ergebnis Text und Tabellenzeilen. Reine
 * Funktionen, keine Rechnung (INV-10).
 */

import type { StressErgebnis, Treiber } from '@immo/sim-core';
import type { BandPunkt } from '../../komponenten/diagramme/Bandverlauf.tsx';
import { euro, monatLang } from '../../spiel/texte.ts';

const NBSP = ' ';

export function bandPunkte(r: Pick<StressErgebnis, 'monate' | 'konto'>): BandPunkt[] {
  return r.monate.map((m, i) => ({
    monat: m,
    p10Cent: r.konto[i]?.p10 ?? 0,
    p50Cent: r.konto[i]?.p50 ?? 0,
    p90Cent: r.konto[i]?.p90 ?? 0,
  }));
}

export interface Auswertung {
  reichweite: string;
  unterschreitung: string;
  reserve: string;
}

/** Texte zu Reichweite und Unterschreitung. Das Minus steht immer als Text, nie nur als Farbe. */
export function auswertung(r: StressErgebnis): Auswertung {
  const h = r.horizontMonate;
  const n = r.reichweite.p10;
  return {
    reichweite:
      n >= h
        ? `Im ungünstigen Fall reicht dein Geld für die ganzen ${h}${NBSP}Monate des Horizonts.`
        : `Im ungünstigen Fall reicht dein Geld ${n}${NBSP}Monate, in der Mitte ${r.reichweite.p50}${NBSP}Monate.`,
    unterschreitung:
      r.unterschreitungAb !== undefined
        ? `Im ungünstigen Fall rutscht dein Konto im ${monatLang(r.unterschreitungAb)} ins Minus.`
        : 'Dein Konto bleibt im ungünstigen Fall im Plus.',
    reserve:
      r.reserveUnterschrittenAb !== undefined
        ? `Deine Reserve-Schwelle wird im ungünstigen Fall im ${monatLang(r.reserveUnterschrittenAb)} unterschritten.`
        : 'Deine Reserve-Schwelle wird im ungünstigen Fall nicht unterschritten.',
  };
}

export interface TabellenZeile {
  monat: string;
  pessimistisch: string;
  mitte: string;
  optimistisch: string;
}

export function tabellenZeilen(punkte: readonly BandPunkt[]): TabellenZeile[] {
  return punkte.map((p) => ({
    monat: monatLang(p.monat as never),
    pessimistisch: euro(p.p10Cent, true),
    mitte: euro(p.p50Cent, true),
    optimistisch: euro(p.p90Cent, true),
  }));
}

export interface TreiberZeile extends Treiber {
  /** Anteil am größten Ausschlag, 0 bis 100. */
  anteil: number;
  text: string;
}

/** Treiber nach Wirkung sortiert (stärkste Verschlechterung zuerst), jeweils mit Betrag als Text. */
export function treiberZeilen(treiber: readonly Treiber[]): TreiberZeile[] {
  const sortiert = [...treiber].sort((a, b) => a.wirkungCent - b.wirkungCent || a.id.localeCompare(b.id));
  const groesste = Math.max(1, ...sortiert.map((t) => Math.abs(t.wirkungCent)));
  return sortiert.map((t) => ({
    ...t,
    anteil: Math.round((Math.abs(t.wirkungCent) * 100) / groesste),
    text:
      t.wirkungCent === 0
        ? 'keine Wirkung auf dein Konto'
        : `${t.wirkungCent < 0 ? 'minus' : 'plus'} ${euro(Math.abs(t.wirkungCent), true)} auf dem Konto am Ende`,
  }));
}
