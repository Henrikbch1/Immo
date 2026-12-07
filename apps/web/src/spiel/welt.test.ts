import { type Marktwert, marktwerte, referenzregionen } from '@immo/data';
import { neuesSpiel, pruefsumme, pw, regionSicht, regionStatisch } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { baueWeltAusDaten, kaskade, lageklasseVon, weltDerApp } from './welt.ts';

const welt = baueWeltAusDaten();

describe('Welt aus @immo/data', () => {
  it('enthält jede Referenzregion genau einmal, sortiert; Hash = pruefsumme(regionen, Regeln, Katalog)', () => {
    expect(welt.regionen.map((r) => r.id)).toEqual(referenzregionen.map((r) => r.id).sort());
    expect(welt.hash).toBe(
      pruefsumme({
        regionen: welt.regionen,
        regeln: welt.regeln,
        bundesregeln: welt.bundesregeln,
        ereignisse: welt.ereignisse,
      }),
    );
    expect(weltDerApp().hash).toBe(welt.hash);
  });

  it('ARS und Name wie die Referenzregion (erstes Gebiet)', () => {
    const bremen = regionStatisch(welt, 'R01');
    expect(bremen).toMatchObject({ ars: '04011', name: 'Stadt Bremen', land: 'HB', lageklasse: 'A' });
    expect(regionStatisch(welt, 'R03').ars).toBe('032410001001');
  });

  it('gemessene Marktwerte werden übernommen, mit ihrem Status', () => {
    const bremen = regionStatisch(welt, 'R01');
    expect(bremen.etwPreisCentJeM2).toEqual({
      wert: 252_000,
      status: 'GESCHÄTZT',
      stufe: 'GEMEINDE',
      quelle: 'plan-09-fokuslaender',
    });
    expect(bremen.mieteCentJeM2).toMatchObject({ wert: 1_150, stufe: 'GEMEINDE' });
    const duesseldorf = regionStatisch(welt, 'R14');
    expect(duesseldorf.etwPreisCentJeM2).toMatchObject({
      wert: 704_000,
      status: 'BELEGT',
      stufe: 'GEMEINDE',
    });
  });

  it('fehlende Werte: Bund × Lagefaktor, Status GESCHÄTZT', () => {
    const hannover = regionStatisch(welt, 'R03');
    expect(hannover.lageklasse).toBe('A');
    expect(hannover.etwPreisCentJeM2).toEqual({
      wert: (pw('welt.bund.etwPreisJeM2') * pw('welt.lagefaktor.preis.A')) / 10_000,
      status: 'GESCHÄTZT',
      stufe: 'BUND',
      quelle: 'welt.bund.etwPreisJeM2 × welt.lagefaktor.preis.A',
    });
    expect(hannover.mieteCentJeM2.stufe).toBe('BUND');
    expect(hannover.mieteCentJeM2.status).toBe('GESCHÄTZT');
  });

  it('jeder Wert ist ein positiver Integer; alles ohne Messung ist GESCHÄTZT', () => {
    for (const r of welt.regionen) {
      for (const w of [r.etwPreisCentJeM2, r.mieteCentJeM2]) {
        expect(Number.isInteger(w.wert) && w.wert > 0).toBe(true);
        if (w.stufe !== 'GEMEINDE') expect(w.status).toBe('GESCHÄTZT');
      }
    }
  });

  it('geschätzte Kaufpreisfaktoren liegen im Band je Lageklasse (02 §2.2: A 25–35, B 20–28, C 16–24, D 12–20)', () => {
    const band = { A: [25, 35], B: [20, 28], C: [16, 24], D: [12, 20] } as const;
    for (const k of ['A', 'B', 'C', 'D'] as const) {
      const preis = kaskade({ kennzahl: 'etwKaufpreis', lageklasse: k }).wert;
      const miete = kaskade({ kennzahl: 'angebotsmiete', lageklasse: k }).wert;
      const faktor = preis / (12 * miete);
      expect(faktor).toBeGreaterThanOrEqual(band[k][0]);
      expect(faktor).toBeLessThanOrEqual(band[k][1]);
    }
  });

  it('Kaskade: Gemeinde vor Kreis vor Bund', () => {
    const gemeinde = marktwerte[0] as Marktwert;
    const kreis = { wert: 200_000, faktorBp: 12_500, quelle: 'kreis-test' };
    expect(kaskade({ kennzahl: 'etwKaufpreis', lageklasse: 'B', gemeinde, kreis }).stufe).toBe('GEMEINDE');
    expect(kaskade({ kennzahl: 'etwKaufpreis', lageklasse: 'B', kreis })).toEqual({
      wert: 250_000,
      status: 'GESCHÄTZT',
      stufe: 'KREIS',
      quelle: 'kreis-test',
    });
    expect(kaskade({ kennzahl: 'etwKaufpreis', lageklasse: 'B' }).stufe).toBe('BUND');
  });

  it('Lageklasse: Zwischenstufen nehmen die erste Klasse', () => {
    expect(lageklasseVon('A/B')).toBe('A');
    expect(lageklasseVon('C/D')).toBe('C');
    expect(lageklasseVon('D')).toBe('D');
    expect(() => lageklasseVon('X')).toThrow();
  });

  it('Bremerhaven (B) liegt je m² unter Stadt Bremen (A), auch nach einem Monat Marktentwicklung', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt });
    const bremen = regionSicht(s, welt, 'R01');
    const bhv = regionSicht(s, welt, 'R02');
    expect(bhv?.preis.centJeM2).toBeLessThan(bremen?.preis.centJeM2 ?? 0);
  });

  it('Datenänderung ändert den Hash', () => {
    const anders = marktwerte.map((m) => (m.regionId === 'R01' ? { ...m, wert: m.wert + 100 } : m));
    expect(baueWeltAusDaten(referenzregionen, anders).hash).not.toBe(welt.hash);
  });
});
