import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { liquiditaet, VERLAUF_MONATE, zeitraumAbgleich } from './liquiditaet.ts';

const WELT = weltMit(MPB_GILT);
const s = monate(startMitObjekt(WELT), WELT, 6);

describe('liquiditaet', () => {
  const l = liquiditaet(s);

  it('Kontostand ist das Girokonto, das Treuhandkonto kommt nicht vor (INV-24)', () => {
    expect(l.kontostand.wert).toBe(s.konten.giroCent);
    expect(JSON.stringify(l)).not.toContain('treuhand');
  });

  it('Reichweite = Liquidität ÷ Ø Abfluss, Rechenweg nennt beide Posten', () => {
    expect(l.reichweite).not.toBeNull();
    expect(l.reichweite?.wert).toBeCloseTo(s.konten.giroCent / l.abflussCent, 6);
    expect(l.reichweite?.herleitung.map((p) => p.schluessel)).toEqual([
      'eingabe.liquide',
      'eingabe.abflussMonat',
    ]);
  });

  it('Krisenabfluss: Kapitaldienst plus Ø Lebenshaltung und das ganze Hausgeld der letzten Monate', () => {
    const n = pw('liquiditaet.krise.mittelMonate');
    const arten = new Set([
      'LEBENSHALTUNG',
      'HAUSGELD_UMLAGEF',
      'HAUSGELD_NICHT_UMLAGEF',
      'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
    ]);
    const summe = s.journal
      .filter((b) => b.monat >= s.uhr.monat - n && b.monat < s.uhr.monat && arten.has(b.art))
      .reduce((a, b) => a - b.betragCent, 0);
    const kapitaldienst = Object.values(s.darlehen).reduce((a, d) => a + d.rateCent, 0);
    expect(l.abflussCent).toBe(Math.round(summe / n) + kapitaldienst);
  });

  it('Verlauf: höchstens 24 Monate, aufsteigend, letzter Wert = aktuelles Konto', () => {
    expect(l.verlauf.length).toBeLessThanOrEqual(VERLAUF_MONATE);
    for (let i = 1; i < l.verlauf.length; i++) {
      expect(l.verlauf[i]?.monat ?? 0).toBeGreaterThan(l.verlauf[i - 1]?.monat ?? 0);
    }
    expect(l.verlauf.at(-1)?.saldoCent).toBe(s.konten.giroCent);
  });

  it('Reserve-Schwelle aus den Einstellungen, Unterschreitung als Flag', () => {
    expect(l.reserveSchwelle.wert).toBe(s.einstellungen.reserveSchwelleCent);
    const knapp = { ...s, einstellungen: { ...s.einstellungen, reserveSchwelleCent: s.konten.giroCent + 1 } };
    expect(liquiditaet(knapp).unterReserve).toBe(true);
    expect(l.unterReserve).toBe(false);
  });
});

describe('zeitraumAbgleich (AK-S27-1)', () => {
  it('Property: Σ Buchungen eines beliebigen Zeitraums = Δ Kontostand', () => {
    const min = s.journal[0]?.monat ?? 0;
    const max = s.uhr.monat;
    fc.assert(
      fc.property(fc.integer({ min, max }), fc.integer({ min, max }), (a, b) => {
        const von = Math.min(a, b) as MonthIndex;
        const bis = Math.max(a, b) as MonthIndex;
        const r = zeitraumAbgleich(s, von, bis);
        expect(r.gleich).toBe(true);
        expect(r.summeCent).toBe(r.deltaCent);
      }),
    );
  });
});
