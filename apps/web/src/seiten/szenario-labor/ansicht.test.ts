import type { MonthIndex, StressErgebnis } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { auswertung, bandPunkte, tabellenZeilen, treiberZeilen } from './ansicht.ts';

const m = (n: number) => n as MonthIndex;
const ergebnis = (u?: number): StressErgebnis => ({
  monate: [m(100), m(101)],
  konto: [
    { p10: 100_000, p50: 200_000, p90: 300_000 },
    { p10: -50_000, p50: 150_000, p90: 400_000 },
  ],
  reichweite: { p10: 1, p50: 36, p90: 36 },
  ...(u !== undefined ? { unterschreitungAb: m(u), reserveUnterschrittenAb: m(u) } : {}),
  betroffen: [],
  treiber: [],
  pfade: 12,
  horizontMonate: 36,
});

describe('Szenario-Labor Ansicht (S-32)', () => {
  it('Band und Tabelle haben je Monat einen Punkt', () => {
    const p = bandPunkte(ergebnis());
    expect(p).toHaveLength(2);
    expect(p[1]).toMatchObject({ p10Cent: -50_000, p50Cent: 150_000, p90Cent: 400_000 });
    expect(tabellenZeilen(p)).toHaveLength(2);
  });

  it('Auswertung nennt das Minus als Text, mit und ohne Unterschreitung', () => {
    expect(auswertung(ergebnis(101)).unterschreitung).toMatch(/ins Minus/);
    expect(auswertung(ergebnis()).unterschreitung).toMatch(/bleibt .* im Plus/);
    expect(auswertung(ergebnis()).reichweite).toMatch(/1 Monate/);
  });

  it('Treiber: stärkste Verschlechterung zuerst, Anteil relativ zum größten Ausschlag', () => {
    const z = treiberZeilen([
      { id: 'A', titel: 'a', wirkungCent: -100 },
      { id: 'B', titel: 'b', wirkungCent: -400 },
      { id: 'C', titel: 'c', wirkungCent: 0 },
    ]);
    expect(z.map((x) => x.id)).toEqual(['B', 'A', 'C']);
    expect(z[0]?.anteil).toBe(100);
    expect(z[1]?.anteil).toBe(25);
    expect(z[2]?.text).toMatch(/keine Wirkung/);
  });

  it('keine Gedankenstriche in den Texten', () => {
    expect(
      JSON.stringify([auswertung(ergebnis(101)), treiberZeilen([{ id: 'A', titel: 'a', wirkungCent: -1 }])]),
    ).not.toMatch(/[–—]/);
  });
});
