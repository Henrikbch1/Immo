import type { AngebotSicht, Wissensstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { anzeigeFuer, dauerText, geprueftAnzahl } from './ansicht.ts';

const expose: AngebotSicht['expose'] = {
  flaecheM2x100: 6400,
  istMieteCent: 82000 as never,
  baujahr: 1978,
  textBausteine: [],
};
const t = (s: string | null) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ');

describe('anzeigeFuer', () => {
  it('unbekannt: nie leer, mit Prüfweg bis Stufe 2', () => {
    const w: Wissensstand = { stufe: 'UNBEKANNT' };
    const a = anzeigeFuer('FEUCHTE', w, expose, 1);
    expect(a).toMatchObject({ art: 'unbekannt', text: 'unbekannt' });
    expect(t(a.hinweis)).toBe('prüfen mit: Besichtigung');
    expect(anzeigeFuer('FEUCHTE', w, expose, 3).hinweis).toBeNull();
  });

  it('Angabe laut Exposé, Hinweis nach Hilfestufe', () => {
    const w: Wissensstand = { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 6400 };
    expect(t(anzeigeFuer('WOHNFLAECHE', w, expose, 1).text)).toBe('64 m² laut Exposé');
    expect(t(anzeigeFuer('WOHNFLAECHE', w, expose, 1).hinweis)).toContain('noch nicht geprüft');
    expect(anzeigeFuer('WOHNFLAECHE', w, expose, 3).hinweis).toBeNull();
  });

  it('Spanne: zwischen … und …, geschätzt', () => {
    const w: Wissensstand = { stufe: 'SCHAETZUNG', spanne: [5800, 6200], basis: 'BESICHTIGUNG' };
    const a = anzeigeFuer('WOHNFLAECHE', w, expose, 2);
    expect(t(a.text)).toBe('zwischen 58 m² und 62 m²');
    expect(a.quelle).toBe('geschätzt');
    expect(t(a.hinweis)).toContain('im Exposé 64 m²');
  });

  it('geprüft: Quelle, Monat und Abweichung zum Exposé', () => {
    const w: Wissensstand = {
      stufe: 'GEPRUEFT',
      wert: 6120,
      genauigkeitBp: 0 as never,
      quelle: 'UNTERLAGE',
      monat: 12 as never,
    };
    const a = anzeigeFuer('WOHNFLAECHE', w, expose, 2);
    expect(t(a.text)).toBe('laut Aufmaß 61,2 m² statt 64 m² im Exposé');
    expect(a.art).toBe('geprueft');
    expect(a.quelle).toMatch(/^Unterlagen, /);
    const gleich = anzeigeFuer('WOHNFLAECHE', { ...w, wert: 6400 }, expose, 2);
    expect(t(gleich.text)).toBe('laut Aufmaß 64 m², wie im Exposé');
  });
});

describe('Zähler und Dauer', () => {
  it('zählt nur geprüfte Merkmale', () => {
    const wissen = {
      MIKROLAGE: { stufe: 'GEPRUEFT' },
      IST_MIETE: { stufe: 'ANGABE' },
      WOHNFLAECHE: { stufe: 'SCHAETZUNG' },
      GEWERKE: { stufe: 'UNBEKANNT' },
      FEUCHTE: { stufe: 'UNBEKANNT' },
      WEG: { stufe: 'AMTLICH' },
      GRUNDBUCH: { stufe: 'UNBEKANNT' },
    } as unknown as AngebotSicht['wissen'];
    expect(geprueftAnzahl({ wissen })).toEqual({ geprueft: 2, gesamt: 7 });
  });
  it('Dauer', () => {
    expect(dauerText(1, 1)).toBe('ca. 1 Monat');
    expect(dauerText(1, 2)).toBe('1 bis 2 Monate');
  });
});
