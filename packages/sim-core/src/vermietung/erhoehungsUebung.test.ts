import { describe, expect, it } from 'vitest';
import type { MonthIndex } from '../kern/kalender.ts';
import { erhoehungsAufgabe } from './erhoehungsUebung.ts';

const heute = 323 as MonthIndex;
const runden = Array.from({ length: 300 }, (_, i) => erhoehungsAufgabe('5eed', i + 1, heute));

describe('Übung Miete erhöhen', () => {
  it('Höchstmiete ist die kleinere der beiden Grenzen und liegt über der heutigen Miete', () => {
    for (const a of runden) {
      expect(a.kappungCent).toBe(Math.round((a.basisCent * (100 + a.kappungBp / 100)) / 100));
      expect(a.vergleichCent).toBe((a.vergleichJeM2Cent * a.flaecheM2x100) / 100);
      expect(a.maximumCent).toBe(Math.min(a.kappungCent, a.vergleichCent));
      expect(a.maximumCent).toBeGreaterThan(a.mieteCent);
      expect(a.mieteCent).toBeGreaterThanOrEqual(a.basisCent);
    }
  });

  it('Sperrfrist: zwölf Monate nach der letzten Erhöhung, neue Miete ab dem dritten Monat nach Zugang', () => {
    for (const a of runden) {
      expect(a.versandAb - a.letzteErhoehung).toBe(12);
      expect(a.darfHeute).toBe(a.versandAb <= heute);
      expect(a.zugang).toBe(Math.max(heute, a.versandAb));
      expect(a.neueMieteAb - a.zugang).toBe(3);
      expect(a.neueMieteAb - a.letzteErhoehung).toBeGreaterThanOrEqual(15);
    }
  });

  it('beide Grenzen und beide Antworten zur Frist kommen vor', () => {
    const kappung = runden.filter((a) => a.kappungCent < a.vergleichCent).length;
    expect(kappung).toBeGreaterThan(60);
    expect(kappung).toBeLessThan(240);
    const nein = runden.filter((a) => !a.darfHeute).length;
    expect(nein).toBeGreaterThan(60);
    expect(nein).toBeLessThan(150);
  });
});
