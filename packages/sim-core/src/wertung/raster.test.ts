import { describe, expect, it } from 'vitest';
import { spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, reichesSpiel, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { RASTER_IDS, rasterAktuell, szenarioRaster } from './raster.ts';

const WELT = weltMit(MPB_GILT);

describe('Bewertungsraster (02 §2.18)', () => {
  it('fünf Kategorien, jede mit Stufe, Zahlen und Kennzahl; keine Gesamtpunktzahl', () => {
    const r = rasterAktuell(startMitObjekt(WELT), WELT);
    expect(r.map((z) => z.id)).toEqual([...RASTER_IDS]);
    for (const z of r) {
      expect(z.kennzahl.schluessel).toMatch(/^raster\./);
      expect(z.kennzahl.herleitung.length).toBeGreaterThan(0);
      expect(Object.keys(z)).not.toContain('punkte');
    }
  });

  it('reproduzierbar: gleicher Stand, gleiches Raster; das Raster ändert den Stand nicht', () => {
    const s = startMitObjekt(WELT);
    const h = spielstandHash(s);
    expect(rasterAktuell(s, WELT)).toEqual(rasterAktuell(s, WELT));
    expect(spielstandHash(s)).toBe(h);
  });

  it('ohne Objekt sind Prüfung, Finanzierung, Streuung und Ertrag offen', () => {
    const r = rasterAktuell(reichesSpiel(WELT), WELT);
    expect(r.filter((z) => z.stufe === 'OFFEN').map((z) => z.id)).toEqual([
      'PRUEFUNG',
      'FINANZIERUNG',
      'STREUUNG',
      'ERTRAG',
    ]);
  });

  it('eine reine Informationsaktion ändert nur die Prüfungssorgfalt', () => {
    const s = startMitObjekt(WELT);
    const o = s.objekte.O1;
    if (!o) throw new Error('kein Objekt');
    const vorher = rasterAktuell(s, WELT);
    const x = tue(s, WELT, { typ: 'besichtigungBuchen', angebotId: o.angebotId });
    // Besichtigung kostet Geld (Liquidität darf sich um diese Buchung bewegen); Stufen außer Prüfung bleiben.
    const nachher = rasterAktuell({ ...x, konten: s.konten, journal: s.journal }, WELT);
    for (const id of RASTER_IDS) {
      const a = vorher.find((z) => z.id === id);
      const b = nachher.find((z) => z.id === id);
      if (id === 'PRUEFUNG') expect(b?.params.mitBeidem).toBe(a?.params.mitBeidem);
      else expect(b).toEqual(a);
    }
  });

  it('Szenario-Bewertung zeigt nur die Kategorien des Szenarios', () => {
    const s = startMitObjekt(WELT);
    expect(szenarioRaster(s, WELT, ['ERTRAG', 'LIQUIDITAET']).map((z) => z.id)).toEqual([
      'LIQUIDITAET',
      'ERTRAG',
    ]);
    expect(szenarioRaster(s, WELT, undefined)).toHaveLength(5);
  });
});
