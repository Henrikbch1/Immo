import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  bundesregeln,
  HB_GEBIETE,
  hebesatzBandbreite,
  hebesatzBandbreiten,
  marktwerte,
  mietrechtFuerGebiet,
  mietrechtFuerGemeinde,
  NDS_GEBIETE,
  NRW_GEBIETE,
  Parameter,
  Quelle,
  referenzregionen,
  referenzregionFuer,
  regionaleQuellen,
  regionaleRegeln,
} from '../src/index.ts';

const HEUTE = '2026-11-29';
const GEBIETE_JSON = new URL('../../../apps/web/public/geo/vg250ew-2025-12-31/gebiete.json', import.meta.url);

describe('Mietrecht je Gemeinde', () => {
  it('Stadt Bremen: Mietpreisbremse, Kappung 15 Prozent', () => {
    const l = mietrechtFuerGemeinde('040110000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kappungsgrenze.wert).toBe(1500);
    expect(l.kuendigungssperrfrist.wert).toBe(3);
  });
  it('Bremerhaven: keine Mietpreisbremse, Kappung 20 Prozent', () => {
    const l = mietrechtFuerGemeinde('040120000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(false);
    expect(l.kappungsgrenze.wert).toBe(2000);
    expect(l.kappungsgrenze.gilt).toBe(false);
  });
  it('Delmenhorst: Bundesregeln', () => {
    const l = mietrechtFuerGemeinde('034010000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(false);
    expect(l.kappungsgrenze.wert).toBe(2000);
    expect(l.kuendigungssperrfrist.wert).toBe(3);
    expect(l.umwandlung250.gilt).toBe(false);
  });
  it('Achim: Mietpreisbremse, 15 Prozent, Sperrfrist 5 Jahre, § 250', () => {
    const l = mietrechtFuerGemeinde('033610001001', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kappungsgrenze.wert).toBe(1500);
    expect(l.kuendigungssperrfrist.wert).toBe(5);
    expect(l.umwandlung250.gilt).toBe(true);
    expect(l.umwandlung250.wert).toBe(6);
  });
  it('Köln: Mietpreisbremse, 15 Prozent, Sperrfrist 8 Jahre, Zweckentfremdung', () => {
    const l = mietrechtFuerGemeinde('053150000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kappungsgrenze.wert).toBe(1500);
    expect(l.kuendigungssperrfrist.wert).toBe(8);
    expect(l.zweckentfremdung.gilt).toBe(true);
    expect(l.umwandlung250.gilt).toBe(false);
  });
  it('Samtgemeinde: Mitgliedsgemeinde trifft über den 9-stelligen Gemeindeverband', () => {
    // Gemeinde Bardowick in der Samtgemeinde Bardowick
    expect(mietrechtFuerGemeinde('033555402004', HEUTE).mietpreisbremse.gilt).toBe(true);
  });
  it('Gültigkeit inklusive Ende, davor und danach Bundesregel', () => {
    expect(mietrechtFuerGemeinde('053150000000', '2029-12-31').mietpreisbremse.gilt).toBe(true);
    expect(mietrechtFuerGemeinde('053150000000', '2030-01-01').mietpreisbremse.gilt).toBe(false);
    expect(mietrechtFuerGemeinde('053150000000', '2030-02-28').kappungsgrenze.wert).toBe(1500);
    expect(mietrechtFuerGemeinde('040110000000', '2025-11-30').mietpreisbremse.gilt).toBe(false);
  });
  it('2030-03-01: NRW-Regeln abgelaufen, Bundesregel', () => {
    const l = mietrechtFuerGemeinde('053150000000', '2030-03-01');
    expect(l.mietpreisbremse.gilt).toBe(false);
    expect(l.kappungsgrenze.wert).toBe(2000);
    expect(l.kuendigungssperrfrist.wert).toBe(3);
    expect(l.kappungsgrenze.regel.id).toBe('bund-kappungsgrenze');
  });
  it('Bundesregeln sind BELEGT', () => {
    for (const b of bundesregeln) expect(b.status).toBe('BELEGT');
  });
  it('Gebietsübersicht zählt betroffene Gemeinden', () => {
    const u = mietrechtFuerGebiet(['053150000000', '053140000000', '051110000000', '034010000000'], HEUTE);
    expect(u.mietpreisbremse).toEqual({ betroffen: 3, gesamt: 4, beispiele: ['Köln', 'Bonn', 'Düsseldorf'] });
    expect(u.zweckentfremdung.betroffen).toBe(2);
  });
});

describe('Gebietslisten', () => {
  it('Listenlängen', () => {
    expect(NDS_GEBIETE).toHaveLength(57);
    expect(NRW_GEBIETE).toHaveLength(57);
    expect(HB_GEBIETE).toHaveLength(1);
  });
  const formatOk = (ars: string, land: string) =>
    (ars.length === 9 || ars.length === 12 || ars.length === 5) && ars.startsWith(land) && /^\d+$/.test(ars);
  it('ARS eindeutig und im richtigen Format', () => {
    for (const [liste, land] of [
      [NDS_GEBIETE, '03'],
      [NRW_GEBIETE, '05'],
      [HB_GEBIETE, '04'],
    ] as const) {
      const alle = liste.map((g) => g.ars);
      expect(new Set(alle).size).toBe(alle.length);
      for (const ars of alle) expect(formatOk(ars, land), ars).toBe(true);
    }
    for (const r of regionaleRegeln)
      for (const g of r.gebiete) {
        expect(formatOk(g.ars, r.land), `${r.id} ${g.ars}`).toBe(true);
        expect([9, 12]).toContain(g.ars.length);
      }
  });
  it('Regeln: Ende nicht vor Beginn, Quelle vorhanden, keine Gedankenstriche', () => {
    const ids = new Set(regionaleQuellen.map((q) => q.quelle_id));
    for (const r of regionaleRegeln) {
      if (r.gueltigBis !== undefined) expect(r.gueltigBis >= r.gueltigAb).toBe(true);
      expect(ids.has(r.quelleId), r.id).toBe(true);
      expect(`${r.rechtsgrundlage}${r.hinweis ?? ''}`).not.toMatch(/[–—]/);
    }
    for (const b of bundesregeln) expect(ids.has(b.quelleId), b.id).toBe(true);
  });
  it('Quellen bestehen das Schema', () => {
    for (const q of regionaleQuellen) expect(Quelle.safeParse(q).success, q.quelle_id).toBe(true);
    expect(new Set(regionaleQuellen.map((q) => q.quelle_id)).size).toBe(regionaleQuellen.length);
  });
  it.skipIf(!existsSync(GEBIETE_JSON))('jede ARS existiert im Gebietsstand, Name passt', () => {
    const j = JSON.parse(readFileSync(GEBIETE_JSON, 'utf8')) as { zeilen: [string, string, ...unknown[]][] };
    const name = new Map(j.zeilen.map((z) => [z[0], z[1]]));
    const alle = [
      ...regionaleRegeln.flatMap((r) => r.gebiete),
      ...referenzregionen.flatMap((r) => r.gebiete),
    ];
    for (const g of alle) {
      expect(name.has(g.ars), g.ars).toBe(true);
      if (!referenzregionen.some((r) => r.gebiete.includes(g))) expect(name.get(g.ars), g.ars).toBe(g.name);
    }
    for (const r of referenzregionen) for (const g of r.gebiete) expect(name.get(g.ars), g.ars).toBe(g.name);
  });
});

describe('Referenzregionen', () => {
  it('23 Stück, IDs R01 bis R23', () => {
    expect(referenzregionen).toHaveLength(23);
    expect(referenzregionen.map((r) => r.id)).toEqual(
      Array.from({ length: 23 }, (_, i) => `R${String(i + 1).padStart(2, '0')}`),
    );
  });
  it('findet Region auch unterhalb eines Kreises', () => {
    expect(referenzregionFuer('053150000000')?.id).toBe('R13');
    expect(referenzregionFuer('034540032032')?.id).toBe('R11');
    expect(referenzregionFuer('033610001001')?.id).toBe('R10');
    expect(referenzregionFuer('053660016016')?.id).toBe('R23');
    expect(referenzregionFuer('010010000000')).toBeUndefined();
  });
  it('Marktwerte: Integer, GESCHAETZT mit Spanne und Lücke', () => {
    const ids = new Set(referenzregionen.map((r) => r.id));
    for (const m of marktwerte) {
      expect(Number.isInteger(m.wert)).toBe(true);
      expect(ids.has(m.regionId)).toBe(true);
      if (m.status === 'GESCHAETZT') {
        expect(m.spanne).toBeDefined();
        expect(m.luecke).toBe('LR-63');
      } else expect(m.sicherheit).toBe('B');
    }
  });
});

describe('Hebesätze', () => {
  it('Parameter bestehen Parameter.parse', () => {
    expect(hebesatzBandbreiten).toHaveLength(3);
    for (const p of hebesatzBandbreiten) expect(Parameter.safeParse(p).success, p.id).toBe(true);
  });
  it('Bandbreiten je Land', () => {
    expect(hebesatzBandbreite('05')?.spanne).toEqual({ min: 37500, max: 70000 });
    expect(hebesatzBandbreite('03')?.spanne).toEqual({ min: 70000, max: 90000 });
    expect(hebesatzBandbreite('04')?.spanne).toEqual({ min: 70000, max: 90000 });
    expect(hebesatzBandbreite('01')).toBeUndefined();
  });
});
