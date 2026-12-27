import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { archetypKgx10, co2Stufe } from '../betriebskosten/co2.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import {
  ausweisFuer,
  ENERGIEKLASSEN,
  energieJeJahrKwh,
  energieklasse,
  klassenGrenze,
  typischerKennwert,
} from './ausweis.ts';
import { AUSWEIS_BEFUNDE, ausweisAufgabe } from './uebung.ts';

const heute = 323 as MonthIndex;

describe('Energieausweis', () => {
  it('ordnet Kennwerte nach Anlage 10 GModG ein, die Grenze gehört zur besseren Klasse', () => {
    expect([30, 31, 50, 75, 76, 100, 130, 160, 200, 250, 251].map(energieklasse)).toEqual([
      'A+',
      'A',
      'A',
      'B',
      'C',
      'C',
      'D',
      'E',
      'F',
      'G',
      'H',
    ]);
    expect(klassenGrenze('H')).toBeNull();
  });

  it('typische Kennwerte: alt schlechter als neu, Wärmepumpe ein Drittel', () => {
    // 55 kg je m² Wohnfläche / 0,268 kg je kWh / 1,2 = 171
    expect(Math.round(typischerKennwert(1955, 'OEL'))).toBe(171);
    // 35 / 0,201 / 1,2 = 145
    expect(Math.round(typischerKennwert(1985, 'GAS'))).toBe(145);
    expect(Math.round(typischerKennwert(2020, 'WP') * 3)).toBe(Math.round(typischerKennwert(2020, 'GAS')));
  });

  it('passt zur CO₂-Stufe der Nebenkostenabrechnung: höhere Stufe, höherer Kennwert', () => {
    const jahre = [1955, 1985, 2010, 2020];
    const werte = jahre.map((j) => typischerKennwert(j, 'GAS'));
    const stufen = jahre.map((j) => co2Stufe(archetypKgx10(j).kgx10));
    expect([...werte].sort((a, b) => b - a)).toEqual(werte);
    expect([...stufen].sort((a, b) => b - a)).toEqual(stufen);
  });

  it('ist immer gültig, bleibt im Kennwert gleich und richtet die Art nach dem alten Recht', () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.integer({ min: 0, max: 700 }),
        fc.integer({ min: 1900, max: 2025 }),
        (k, m, baujahr) => {
          const e = { seed: 's', schluessel: k, baujahr, traeger: 'GAS' as const, wohnungen: 3 };
          const a = ausweisFuer({ ...e, heute: m as MonthIndex });
          expect(a.ausgestellt).toBeLessThanOrEqual(m);
          expect(a.gueltigBis).toBeGreaterThanOrEqual(m);
          expect(a.kennwert).toBe(ausweisFuer({ ...e, heute: plusMonate(m as MonthIndex, 77) }).kennwert);
          if (a.art === 'BEDARF') expect(baujahr).toBeLessThan(1978);
        },
      ),
    );
  });

  it('rechnet den Verbrauch auf die Nutzfläche hoch', () => {
    // 145 kWh × 60 m² × 1,2
    expect(energieJeJahrKwh(145, 6_000)).toBe(10_440);
  });
});

describe('Übung Energieausweis', () => {
  it('jede Aufgabe hat genau den angesagten Fehler, und alle Fehler kommen vor', () => {
    const gesehen = new Set<string>();
    for (let r = 1; r <= 200; r++) {
      const { ausweis: a, richtig } = ausweisAufgabe('u', r, heute);
      gesehen.add(richtig);
      expect(a.gueltigBis < heute).toBe(richtig === 'ABGELAUFEN');
      expect(a.klasse !== energieklasse(a.kennwert)).toBe(richtig === 'KLASSE_FALSCH');
      expect(ENERGIEKLASSEN).toContain(a.klasse);
      expect(a.gueltigBis - a.ausgestellt).toBe(119);
    }
    expect(gesehen.size).toBe(AUSWEIS_BEFUNDE.length);
  });
});
