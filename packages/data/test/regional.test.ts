import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BB_GEBIETE,
  BESTANDSMIETE_QUELLE,
  BW_GEBIETE_2026,
  BW_GEBIETE_2027,
  BY_GEBIETE,
  bestandsmieteBund,
  bestandsmieteFuer,
  bestandsmieten,
  bundesregeln,
  ERFASSTE_LAENDER,
  HB_GEBIETE,
  HE_GEBIETE,
  hebesatzBandbreite,
  hebesatzBandbreiten,
  LAENDER,
  LAND_ABDECKUNG,
  MIETRECHT_THEMEN,
  marktwerte,
  mietrechtFuerGebiet,
  mietrechtFuerGemeinde,
  NDS_GEBIETE,
  NRW_GEBIETE,
  Parameter,
  Quelle,
  realsteuerLand,
  referenzregionen,
  referenzregionFuer,
  regionaleQuellen,
  regionaleRegeln,
  SH_GEBIETE,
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

describe('Mietrecht alle Länder (Stichtag 2026-11-29)', () => {
  it('München: Mietpreisbremse, 15 Prozent, Sperrfrist 10 Jahre', () => {
    const l = mietrechtFuerGemeinde('091620000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kappungsgrenze.wert).toBe(1500);
    expect(l.kuendigungssperrfrist.wert).toBe(10);
  });
  it('Emmering in Ebersberg und Fürstenfeldbruck, Gemeinde in einer Verwaltungsgemeinschaft', () => {
    expect(mietrechtFuerGemeinde('091755112136', HEUTE).mietpreisbremse.gilt).toBe(true);
    expect(mietrechtFuerGemeinde('091790119119', HEUTE).mietpreisbremse.gilt).toBe(true);
  });
  it('Berlin: Mietpreisbremse, 15 Prozent, § 250', () => {
    const l = mietrechtFuerGemeinde('110000000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kappungsgrenze.wert).toBe(1500);
    expect(l.umwandlung250.gilt).toBe(true);
  });
  it('Hamburg, Potsdam, Dresden, Erfurt, Mainz: Mietpreisbremse', () => {
    for (const ars of ['020000000000', '120540000000', '146120000000', '160510000000', '073150000000'])
      expect(mietrechtFuerGemeinde(ars, HEUTE).mietpreisbremse.gilt, ars).toBe(true);
  });
  it('Frankfurt am Main: Mietpreisbremse, Sperrfrist 6 Jahre', () => {
    const l = mietrechtFuerGemeinde('064120000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kuendigungssperrfrist.wert).toBe(6);
  });
  it('Rhein-Pfalz-Kreis trifft über den Kreis-Präfix, Alzey-Worms nur Mietpreisbremse', () => {
    const limburgerhof = mietrechtFuerGemeinde('073380017017', HEUTE);
    expect(limburgerhof.mietpreisbremse.gilt).toBe(true);
    expect(limburgerhof.kappungsgrenze.wert).toBe(1500);
    const alzey = mietrechtFuerGemeinde('073310003003', HEUTE);
    expect(alzey.mietpreisbremse.gilt).toBe(true);
    expect(alzey.kappungsgrenze.gilt).toBe(false);
  });
  it('Saarbrücken: keine Mietpreisbremse, 20 Prozent, Abdeckung keine Verordnung', () => {
    const l = mietrechtFuerGemeinde('100410100100', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(false);
    expect(l.mietpreisbremse.abdeckung).toBe('keine-verordnung');
    expect(l.kappungsgrenze.wert).toBe(2000);
    expect(l.kappungsgrenze.abdeckung).toBe('keine-verordnung');
    expect(l.kuendigungssperrfrist.abdeckung).toBe('ungeprueft');
  });
  it('Magdeburg: keine Mietpreisbremse', () => {
    const l = mietrechtFuerGemeinde('150030000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(false);
    expect(l.mietpreisbremse.abdeckung).toBe('keine-verordnung');
  });
  it('Kiel: keine Mietpreisbremse, aber Kappung 15 Prozent', () => {
    const l = mietrechtFuerGemeinde('010020000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(false);
    expect(l.kappungsgrenze.gilt).toBe(true);
    expect(l.kappungsgrenze.wert).toBe(1500);
    expect(l.kappungsgrenze.abdeckung).toBe('erfasst');
  });
  it('Stuttgart: Mietpreisbremse, Sperrfrist 5 Jahre', () => {
    const l = mietrechtFuerGemeinde('081110000000', HEUTE);
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.kuendigungssperrfrist.wert).toBe(5);
  });
  it('Mannheim: erst ab 2027 mit Mietpreisbremse', () => {
    expect(mietrechtFuerGemeinde('082220000000', HEUTE).mietpreisbremse.gilt).toBe(false);
    const l = mietrechtFuerGemeinde('082220000000', '2027-01-01');
    expect(l.mietpreisbremse.gilt).toBe(true);
    expect(l.mietpreisbremse.regel.status).toBe('GESCHAETZT');
  });
  it('Potsdam: Sperrfrist ungeprüft, Bundeswert', () => {
    const l = mietrechtFuerGemeinde('120540000000', HEUTE);
    expect(l.kuendigungssperrfrist.abdeckung).toBe('ungeprueft');
    expect(l.kuendigungssperrfrist.wert).toBe(3);
  });
  it('Abdeckung für alle 16 Länder und alle Themen, bisherige Länder erfasst', () => {
    expect(ERFASSTE_LAENDER).toHaveLength(16);
    for (const land of ERFASSTE_LAENDER)
      for (const thema of MIETRECHT_THEMEN)
        expect(LAND_ABDECKUNG[land]?.[thema], `${land} ${thema}`).toBeDefined();
    for (const land of ['03', '04', '05'])
      for (const thema of MIETRECHT_THEMEN) expect(LAND_ABDECKUNG[land]?.[thema]).toBe('erfasst');
    expect(mietrechtFuerGemeinde('053150000000', HEUTE).mietpreisbremse.abdeckung).toBe('erfasst');
  });
  it('Regeln nur in Ländern und Themen mit Abdeckung erfasst', () => {
    for (const r of regionaleRegeln) expect(LAND_ABDECKUNG[r.land]?.[r.thema], r.id).toBe('erfasst');
  });
  it('Status passt zur Sicherheit', () => {
    for (const r of regionaleRegeln) {
      if (r.sicherheit === 'C') expect(r.status, r.id).toBe('GESCHAETZT');
      if (r.status === 'GESCHAETZT') expect(r.hinweis, r.id).toBeDefined();
    }
  });
});

describe('Gebietslisten', () => {
  it('Listenlängen', () => {
    expect(NDS_GEBIETE).toHaveLength(57);
    expect(NRW_GEBIETE).toHaveLength(57);
    expect(HB_GEBIETE).toHaveLength(1);
    expect(BY_GEBIETE).toHaveLength(285);
    expect(BW_GEBIETE_2026).toHaveLength(130);
    expect(BW_GEBIETE_2027).toHaveLength(133);
    expect(HE_GEBIETE).toHaveLength(71);
    expect(SH_GEBIETE).toHaveLength(62);
    expect(BB_GEBIETE).toHaveLength(36);
  });
  const formatOk = (ars: string, land: string) =>
    (ars.length === 9 || ars.length === 12 || ars.length === 5) && ars.startsWith(land) && /^\d+$/.test(ars);
  it('ARS eindeutig und im richtigen Format', () => {
    for (const [liste, land] of [
      [NDS_GEBIETE, '03'],
      [NRW_GEBIETE, '05'],
      [HB_GEBIETE, '04'],
      [BY_GEBIETE, '09'],
      [BW_GEBIETE_2027, '08'],
      [HE_GEBIETE, '06'],
      [SH_GEBIETE, '01'],
      [BB_GEBIETE, '12'],
    ] as const) {
      const alle = liste.map((g) => g.ars);
      expect(new Set(alle).size).toBe(alle.length);
      for (const ars of alle) expect(formatOk(ars, land), ars).toBe(true);
    }
    for (const r of regionaleRegeln)
      for (const g of r.gebiete) {
        expect(formatOk(g.ars, r.land), `${r.id} ${g.ars}`).toBe(true);
        expect([5, 9, 12]).toContain(g.ars.length);
      }
  });
  it('Regeln: Ende nicht vor Beginn, Quelle vorhanden, keine Gedankenstriche', () => {
    const ids = new Set(regionaleQuellen.map((q) => q.quelle_id));
    for (const r of regionaleRegeln) {
      if (r.gueltigBis !== undefined) expect(r.gueltigBis >= r.gueltigAb).toBe(true);
      expect(ids.has(r.quelleId), r.id).toBe(true);
      expect(`${r.rechtsgrundlage}${r.hinweis ?? ''}`).not.toMatch(/[–—]| · /);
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
  it('60 Stück, IDs R01 bis R60 lückenlos; die 23 Regionen von vor ZL behalten ihre Nummern', () => {
    expect(referenzregionen.map((r) => r.id)).toEqual(
      Array.from({ length: 60 }, (_, i) => `R${String(i + 1).padStart(2, '0')}`),
    );
    expect(referenzregionen.findIndex((r) => !['NDS', 'NRW', 'HB'].includes(r.land))).toBe(23);
  });
  it('jedes der 16 Länder hat eine Region, und Land und ARS passen zusammen', () => {
    const land = new Map<string, Set<string>>();
    for (const r of referenzregionen)
      for (const g of r.gebiete)
        land.set(g.ars.slice(0, 2), (land.get(g.ars.slice(0, 2)) ?? new Set()).add(r.land));
    expect([...land.keys()].sort()).toEqual([...LAENDER].sort());
    for (const [ars, laender] of land) expect(laender.size, ars).toBe(1);
  });
  it('kein Gebiet gehört zu zwei Regionen', () => {
    const ars = referenzregionen.flatMap((r) => r.gebiete.map((g) => g.ars));
    for (const a of ars)
      expect(
        ars.filter((b) => a.startsWith(b)),
        a,
      ).toHaveLength(1);
  });
  it('findet Region auch unterhalb eines Kreises', () => {
    expect(referenzregionFuer('053150000000')?.id).toBe('R13');
    expect(referenzregionFuer('034540032032')?.id).toBe('R11');
    expect(referenzregionFuer('033610001001')?.id).toBe('R10');
    expect(referenzregionFuer('053660016016')?.id).toBe('R23');
    expect(referenzregionFuer('010020000000')?.id).toBe('R25');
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

describe('Bestandsmieten je Kreis (Zensus 2022, ZL)', () => {
  it('Bundeswert passt zum veröffentlichten Zensuswert von 7,28 €, alle 400 Kreise haben einen Wert', () => {
    expect(Math.abs(bestandsmieteBund.centJeM2 - 728)).toBeLessThanOrEqual(1);
    expect(bestandsmieten).toHaveLength(400);
    for (const b of bestandsmieten) {
      expect(b.ars).toMatch(/^\d{5}$/);
      expect(b.centJeM2, b.ars).toBeGreaterThan(300);
      expect(b.centJeM2, b.ars).toBeLessThan(1_500);
      expect(b.wohnungen, b.ars).toBeGreaterThan(0);
    }
  });
  it('das Mittel der Kreise, gewichtet mit den Wohnungen, ergibt den Bundeswert', () => {
    const n = bestandsmieten.reduce((s, b) => s + b.wohnungen, 0);
    const mittel = bestandsmieten.reduce((s, b) => s + b.centJeM2 * b.wohnungen, 0) / n;
    expect(Math.abs(mittel - bestandsmieteBund.centJeM2)).toBeLessThanOrEqual(1);
    // Zellen am Rand der Karte fallen heraus, aber höchstens 1 %.
    expect(n / bestandsmieteBund.wohnungen).toBeGreaterThan(0.99);
  });
  it('gilt auch für Gemeinden unter dem Kreis und für ein ganzes Land; die Quelle steht im Verzeichnis', () => {
    expect(bestandsmieteFuer('100410100100')).toEqual(bestandsmieteFuer('10041'));
    // Berlin ist Land und Kreis zugleich, beide Werte müssen gleich sein.
    expect(bestandsmieteFuer('11')?.centJeM2).toBe(bestandsmieteFuer('11000')?.centJeM2);
    expect(bestandsmieteFuer('99')).toBeUndefined();
    expect(regionaleQuellen.some((q) => q.quelle_id === BESTANDSMIETE_QUELLE)).toBe(true);
    for (const r of referenzregionen) expect(bestandsmieteFuer(r.gebiete[0]?.ars ?? ''), r.id).toBeDefined();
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
  it('Realsteuern je Land: Grundsteuer B 2021 und Gewerbesteuer 2025 geschätzt (nicht im Vault)', () => {
    const ids = new Set(regionaleQuellen.map((q) => q.quelle_id));
    for (let i = 1; i <= 16; i++) {
      const r = realsteuerLand(String(i).padStart(2, '0'));
      expect(r).toBeDefined();
      if (r === undefined) continue;
      expect(r.grundsteuerB.status).toBe('GESCHAETZT');
      expect(r.grundsteuerB.spanne).toEqual({ min: r.grundsteuerB.wert, max: r.grundsteuerB.wert });
      expect(r.grundsteuerB.luecke).toBe('LR-58');
      expect(r.gewerbesteuer.status).toBe('GESCHAETZT');
      for (const q of [...r.grundsteuerB.quellen, ...r.gewerbesteuer.quellen])
        expect(ids.has(q), q).toBe(true);
    }
    expect(realsteuerLand('09')?.grundsteuerB.wert).toBe(39600);
    expect(realsteuerLand('11')?.grundsteuerB.wert).toBe(81000);
    expect(realsteuerLand('09')?.gewerbesteuer.wert).toBe(37690);
    expect(realsteuerLand('02')?.gewerbesteuer.wert).toBe(47000);
    expect(realsteuerLand('17')).toBeUndefined();
  });
});
