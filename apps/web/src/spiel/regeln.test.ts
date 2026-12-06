import { mietrechtFuerGemeinde, referenzregionen } from '@immo/data';
import { monthIndex, regelAufloesen, regelFuerRegion } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { gemeindeArsFuerRegel, monatAb, monatBisExklusiv } from './regeln.ts';
import { baueWeltAusDaten } from './welt.ts';

const welt = baueWeltAusDaten();
const iso = (m: number): string => `${2000 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`;

describe('Mietrechtsregeln in der Welt', () => {
  it('ISO-Daten werden Monate: Beginn mitten im Monat gilt erst im Folgemonat, Ende ist exklusiv', () => {
    expect(monatAb('2024-09-01')).toBe(monthIndex(2024, 9));
    expect(monatAb('2025-07-11')).toBe(monthIndex(2025, 8));
    expect(monatAb('0001-01-01')).toBe(monthIndex(2000, 1));
    expect(monatBisExklusiv('2029-08-31')).toBe(monthIndex(2029, 9));
  });

  it('Stadt Bremen: Kappung 15 % mit Quelle und Stand und Konfliktfeld; Delmenhorst 20 % über den Bund', () => {
    const t = monthIndex(2026, 12);
    const hb = regelFuerRegion(welt, 'R01', 'kappungsgrenze', t);
    expect(hb).toMatchObject({ wert: 1_500, herkunft: 'REGION', regelId: 'hb-kappungsgrenze' });
    expect(hb.quelle).toContain('Kappungsgrenzen-Verordnung');
    expect(hb.stand).toMatch(/^2026-/);
    expect(hb.konflikt).toContain('06.08.2024 oder Inkrafttreten am 01.09.2024');
    const dm = regelFuerRegion(welt, 'R09', 'kappungsgrenze', t);
    expect(dm).toMatchObject({ wert: 2_000, herkunft: 'BUND', regelId: 'bund-kappungsgrenze' });
  });

  it('Gegenprobe: für alle Referenzregionen und drei Stichtage wie `mietrechtFuerGemeinde`', () => {
    const ende = monthIndex(2029, 9); // erster Monat nach dem Ende der HB-Kappung (31.08.2029)
    const stichtage = [monthIndex(2026, 12), (ende - 1) as typeof ende, ende];
    for (const r of referenzregionen) {
      const region = welt.regionen.find((x) => x.id === r.id);
      if (!region) throw new Error(r.id);
      for (const t of stichtage) {
        for (const thema of ['kappungsgrenze', 'mietpreisbremse', 'kuendigungssperrfrist'] as const) {
          const kern = regelAufloesen(welt.regeln ?? [], welt.bundesregeln ?? [], thema, region.ars, t);
          const daten = mietrechtFuerGemeinde(gemeindeArsFuerRegel(region.ars), iso(t))[thema];
          expect([r.id, thema, t, kern.wert]).toEqual([r.id, thema, t, daten.wert]);
        }
      }
    }
  });

  it('HB-Kappung endet mit dem 31.08.2029: der Monat danach fällt auf 20 % zurück', () => {
    const vorher = regelFuerRegion(welt, 'R01', 'kappungsgrenze', monthIndex(2029, 8));
    const nachher = regelFuerRegion(welt, 'R01', 'kappungsgrenze', monthIndex(2029, 9));
    expect([vorher.wert, nachher.wert]).toEqual([1_500, 2_000]);
  });
});
