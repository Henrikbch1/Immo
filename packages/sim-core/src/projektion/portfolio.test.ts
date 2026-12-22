import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Objekt } from '../bestand/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { portfolioFixture } from '../testhelfer/portfolio.ts';
import { objektDetail } from './objektDetail.ts';
import { LINSEN, portfolio } from './portfolio.ts';

const wert = (k: { wert: number }) => k.wert;

describe('Portfolio-Projektion', () => {
  const WELT = weltMit(MPB_GILT);

  it('einzelnes Objekt: eine Zeile, alle Linsen bewertet', () => {
    const s = startMitObjekt(WELT, undefined, 'MFH');
    const p = portfolio(s, WELT);
    expect(p.zeilen).toHaveLength(1);
    expect(p.summe.objekte).toBe(1);
    for (const l of LINSEN) {
      expect(p.zeilen[0]?.werte[l].length).toBeGreaterThan(0);
      expect(p.zeilen[0]?.bewertung[l].code).toMatch(/\./);
    }
    // Mit einem Objekt gibt es keine Konzentration.
    expect(p.klumpen.every((k) => k.bewertung.stufe === 'GUT' || k.art === 'BINDUNGSENDE')).toBe(true);
  });

  it('Cashflow je Objekt ist im Objekt-Detail und im Portfolio derselbe, auch mit Hauspolice und Verwalter (B-17)', () => {
    let s = monate(startMitObjekt(WELT, undefined, 'MFH'), WELT, 1);
    s = tue(s, WELT, { typ: 'delegieren', objektId: 'O1', rolle: 'MIETVERWALTUNG' });
    s = monate(s, WELT, 2);
    const arten = s.journal.filter((b) => b.monat === s.uhr.monat - 1).map((b) => b.art);
    expect(arten).toContain('VERSICHERUNG_PRAEMIE');
    expect(objektDetail(s, WELT, 'O1').cashflowIst.nachFinanzierungCent).toBe(
      portfolio(s, WELT).summe.cashflowNachFinanzierung.wert,
    );
  });

  it('leerer Bestand: keine Zeilen, Summen null', () => {
    const s = startMitObjekt(WELT);
    const leer = { ...s, objekte: {} };
    const p = portfolio(leer, WELT);
    expect(p.zeilen).toHaveLength(0);
    expect(wert(p.summe.marktwert)).toBe(0);
    expect(wert(p.summe.beleihung)).toBe(0);
  });

  it('AK-S20-2: Summenleiste ist die Summe der Zeilen (Property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 12 }), (n) => {
        const { s, welt } = portfolioFixture(n);
        const p = portfolio(s, welt);
        expect(p.zeilen).toHaveLength(n);
        const mw = p.zeilen.reduce((a, z) => a + (z.werte.WERT[0]?.wert ?? 0), 0);
        const rs = p.zeilen.reduce((a, z) => a + (z.werte.FINANZIERUNG[0]?.wert ?? 0), 0);
        const cf = p.zeilen.reduce((a, z) => a + (z.werte.CASHFLOW[0]?.wert ?? 0), 0);
        expect(wert(p.summe.marktwert)).toBe(mw);
        expect(wert(p.summe.restschuld)).toBe(rs);
        expect(wert(p.summe.cashflowNachFinanzierung)).toBe(cf);
        expect(p.summe.einheiten).toBe(p.zeilen.reduce((a, z) => a + z.einheiten, 0));
      }),
      { numRuns: 8 },
    );
  });

  it('AK-S20-3: jede Linse hat Stufe und Code, auch bei Schulden und Leerstand', () => {
    const { s, welt } = portfolioFixture(9);
    const p = portfolio(s, welt);
    for (const z of p.zeilen)
      for (const l of LINSEN) {
        expect(['GUT', 'ACHTUNG', 'KRITISCH']).toContain(z.bewertung[l].stufe);
        expect(z.bewertung[l].code.length).toBeGreaterThan(0);
      }
    // O3 hat kein Darlehen (i % 3 === 0).
    expect(p.zeilen.find((z) => z.objekt === 'O3')?.bewertung.FINANZIERUNG.code).toBe(
      'finanzierung.schuldenfrei',
    );
  });

  it('Klumpen: Kennzahl mit Rechenweg, Gruppe nach Region und Bank', () => {
    const { s, welt } = portfolioFixture(6);
    const p = portfolio(s, welt, 'BANK');
    const region = p.klumpen.find((k) => k.art === 'REGION');
    expect(region?.gruppe).toBe('R01');
    expect(region?.kennzahl.wert).toBe(10_000);
    expect(region?.kennzahl.herleitung.length).toBeGreaterThan(0);
    expect(region?.bewertung.stufe).toBe('ACHTUNG');
    expect(p.gruppen?.reduce((a, g) => a + g.objekte, 0)).toBe(6);
  });

  it('ein Objekt streut nicht, ohne Schulden gibt es keine Aussage zu Bank und Bindung (Nachtlauf B-05)', () => {
    const codes = (s: Spielstand) => portfolio(s, WELT).klumpen.map((k) => k.bewertung.code);
    const ohne = startMitObjekt(WELT);
    expect(codes(ohne)).toEqual([
      'klumpen.regionEinObjekt',
      'klumpen.keineSchulden',
      'klumpen.keineSchulden',
    ]);
    const basis = standMitDarlehen(WELT, 12);
    const o1 = basis.objekte.O1 as Objekt;
    const mit = { ...basis, objekte: { O1: { ...o1, darlehenIds: ['L1'] } } };
    expect(codes(mit)).toEqual([
      'klumpen.regionEinObjekt',
      'klumpen.bankEinObjekt',
      'klumpen.bindungVerteilt',
    ]);
  });

  it('Messung: 200 Objekte mit rund 1.000 Einheiten in unter fünf Sekunden', () => {
    const { s, welt } = portfolioFixture(200);
    const t0 = Date.now();
    const p = portfolio(s, welt, 'REGION');
    const ms = Date.now() - t0;
    expect(p.zeilen).toHaveLength(200);
    expect(p.summe.einheiten).toBeGreaterThanOrEqual(600);
    expect(ms).toBeLessThan(5_000);
  }, 60_000);
});
