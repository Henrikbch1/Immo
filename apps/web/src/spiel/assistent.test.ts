import { monthIndex, neuesSpiel, START_REGION, STARTPROFIL_IDS, startwerte, weiter } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { eigeneAngabenAus, folgenvorschau, regionAngaben, vorbelegung, vorschauWerte } from './assistent.ts';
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
  it('Vorbelegung S6 = Einsteiger-Werte, Region Bremen mit Gemeinde-ARS', () => {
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
      regionArs: START_REGION.ars,
      regionName: START_REGION.name,
    });
  });

  it('ungültige Eingaben ergeben null; andere Region übernimmt ARS und Namen', () => {
    const f = vorbelegung();
    expect(eigeneAngabenAus({ ...f, netto: 'abc' })).toBeNull();
    expect(eigeneAngabenAus({ ...f, netto: '0' })).toBeNull();
    expect(eigeneAngabenAus({ ...f, startkapital: '-1' })).toBeNull();
    expect(eigeneAngabenAus({ ...f, regionId: 'R99' })).toBeNull();
    expect(regionAngaben('R12')).toEqual({ regionArs: '033520011011', regionName: 'Cuxhaven / Küste' });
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
