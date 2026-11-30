import { referenzregionen, referenzregionFuer } from '@immo/data';
import { monthIndex, neuesSpiel, START_REGION, STARTPROFIL_IDS, startwerte, weiter } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import {
  eigeneAngabenAus,
  folgenvorschau,
  pruefeFelder,
  regionAngaben,
  vorbelegung,
  vorschauWerte,
} from './assistent.ts';
import {
  anzahlJeFilter,
  demnaechst,
  letzterMonat,
  nachrichten,
  reserveMonate,
  zeilenMitMonaten,
} from './auswertung.ts';

const SEED = '00112233445566778899aabbccddeeff';

describe('Startassistent', () => {
  it('Vorbelegung S6 = Einsteiger-Werte, Region Bremen (R01) mit der ARS der Referenzregion', () => {
    const f = vorbelegung();
    expect(f).toEqual({
      netto: '3.100',
      lebenshaltung: '2.350',
      startkapital: '45.000',
      haushalt: 'SINGLE',
      regionId: 'R01',
    });
    expect(eigeneAngabenAus(f)).toEqual({
      nettoMonatCent: 310_000,
      lebenshaltungMonatCent: 235_000,
      eigenkapitalCent: 4_500_000,
      haushalt: 'SINGLE',
      regionId: 'R01',
      regionArs: START_REGION.ars,
      regionName: START_REGION.name,
    });
  });

  it('Region: ID gespeichert, ARS einheitlich auf der Ebene der Referenzregion', () => {
    const r01 = referenzregionen.find((r) => r.id === START_REGION.id);
    expect(r01?.gebiete[0]?.ars).toBe(START_REGION.ars);
    expect(regionAngaben('R01')).toEqual({ regionId: 'R01', regionArs: '04011', regionName: 'Bremen' });
    expect(regionAngaben('R10')?.regionId).toBe('R10');
    for (const r of referenzregionen) {
      const a = regionAngaben(r.id);
      expect(a?.regionId).toBe(r.id);
      expect(a?.regionArs).toBe(r.gebiete[0]?.ars);
      expect(referenzregionFuer(a?.regionArs ?? '')?.id).toBe(r.id);
    }
    const eigene = eigeneAngabenAus(vorbelegung());
    if (!eigene) throw new Error('Vorbelegung ungültig');
    const s = neuesSpiel({ profilId: 'S6', seed: SEED, eigeneAngaben: eigene });
    expect(s.spieler).toMatchObject({ regionId: 'R01', regionArs: '04011' });
    expect(neuesSpiel({ profilId: 'S1', seed: SEED }).spieler).toMatchObject({
      regionId: 'R01',
      regionArs: '04011',
    });
  });

  it('Obergrenze der Lebenshaltung (10× Netto) wie im Kern, mit Erklärung statt stiller Sperre', () => {
    const f = { ...vorbelegung(), netto: '3.100' };
    expect(eigeneAngabenAus({ ...f, lebenshaltung: '31.000' })?.lebenshaltungMonatCent).toBe(3_100_000);
    const zuHoch = { ...f, lebenshaltung: '31.000,01' };
    expect(eigeneAngabenAus(zuHoch)).toBeNull();
    const p = pruefeFelder(zuHoch);
    expect(p.fehler).toContain('10-Fache');
    expect(p.fehler).toContain('31.000\u00a0€');
    expect(pruefeFelder({ ...f, netto: 'abc' }).fehler).toContain('gültig');
    expect(pruefeFelder(f).fehler).toBeNull();
  });

  it('ungültige Eingaben ergeben null; andere Region übernimmt ARS und Namen', () => {
    const f = vorbelegung();
    expect(eigeneAngabenAus({ ...f, netto: 'abc' })).toBeNull();
    expect(eigeneAngabenAus({ ...f, netto: '0' })).toBeNull();
    expect(eigeneAngabenAus({ ...f, startkapital: '-1' })).toBeNull();
    expect(eigeneAngabenAus({ ...f, regionId: 'R99' })).toBeNull();
    expect(regionAngaben('R12')).toEqual({
      regionId: 'R12',
      regionArs: '033520011011',
      regionName: 'Cuxhaven / Küste',
    });
    expect(eigeneAngabenAus({ ...f, netto: '2.800,50' })?.nettoMonatCent).toBe(280_050);
  });

  it('S1 bis S5 zeigen die Startwerte des Kerns; S6 mit eigenen Angaben', () => {
    for (const id of STARTPROFIL_IDS) expect(vorschauWerte(id, null)).toEqual(startwerte(id));
    const eigene = eigeneAngabenAus({ ...vorbelegung(), netto: '4.000', haushalt: 'PAAR' });
    const w = vorschauWerte('S6', eigene);
    expect(w).toMatchObject({ nettoMonatCent: 400_000, haushalt: 'PAAR', erwachsene: 2 });
  });

  it('Folgenvorschau S1: Startkapital, Gehalt, Lebenshaltung, Stand nach zwölf Monaten', () => {
    expect(folgenvorschau(startwerte('S1'))).toEqual([
      'Dein Konto startet mit 45.000 €, jeden Monat kommen 3.100 € Gehalt, 2.350 € gehen für Lebenshaltung ab.',
      'Nach zwölf Monaten stehen damit 54.000 € auf deinem Konto.',
    ]);
    expect(folgenvorschau(startwerte('S4'))[0]).toContain('im Schnitt 4.000');
  });
});

describe('Auswertung für Cockpit und Posteingang', () => {
  it('Reserve, letzter Monat und Veränderung', () => {
    let s = neuesSpiel({ profilId: 'S1', seed: SEED });
    expect(reserveMonate(s)).toBeCloseTo(4_500_000 / 235_000);
    expect(letzterMonat(s)).toEqual({ abschluss: null, veraenderungCent: null });
    s = weiter(s, { typ: 'MONAT' }).stand;
    expect(letzterMonat(s).veraenderungCent).toBeNull();
    s = weiter(s, { typ: 'MONAT' }).stand;
    expect(letzterMonat(s)).toMatchObject({ abschluss: { saldoCent: 75_000 }, veraenderungCent: 0 });
  });

  it('Demnächst: Monatsabschluss und Januar', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    expect(demnaechst(s).map((t) => [t.art, t.monat])).toEqual([
      ['MONATSABSCHLUSS', monthIndex(2026, 11)],
      ['NEUES_JAHR', monthIndex(2027, 1)],
    ]);
  });

  it('Posteingang: Filter, Sortierung, Monatsköpfe, 200 Einträge', () => {
    let s = neuesSpiel({ profilId: 'S1', seed: SEED });
    s = weiter(s, { typ: 'BIS_DATUM', ziel: monthIndex(2043, 1) }).stand;
    const info = nachrichten(s, 'info');
    expect(info.length).toBeGreaterThanOrEqual(200);
    expect(anzahlJeFilter(s)).toMatchObject({ offen: 0, info: info.length });
    expect(info[0]?.monat).toBeGreaterThanOrEqual(info.at(-1)?.monat ?? 0);
    const zeilen = zeilenMitMonaten(info);
    expect(zeilen[0]?.typ).toBe('monat');
    expect(zeilen.filter((z) => z.typ === 'nachricht')).toHaveLength(info.length);
  });
});
