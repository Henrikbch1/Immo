import { describe, expect, it } from 'vitest';
import { dichteJeQkm, herleitungDichte, parseGebiete, suche, suchschluessel } from '../src/index.ts';

const felder = ['ars', 'name', 'ebene', 'bez', 'parent', 'einwohner', 'flaecheHa'];
const fixture = {
  version: 't',
  stand: '2025-12-31',
  felder,
  zeilen: [
    ['03', 'Niedersachsen', 'L', 'Land', null, 8000000, 4000000],
    ['05', 'Nordrhein-Westfalen', 'L', 'Land', null, 18000000, 3400000],
    ['03361', 'Verden', 'K', 'Landkreis', '03', 140000, 78000],
    ['033615401', 'Samtgemeinde Test', 'V', 'Samtgemeinde', '03361', 20000, 10000],
    ['033610001001', 'Achim', 'G', 'Stadt', '03361', 32000, 5000],
    ['033615401002', 'Köln-Dorf (Test)', 'G', 'Gemeinde', '033615401', 3000, 0],
    ['05315', 'Köln', 'K', 'Kreisfreie Stadt', '05', 1000000, 40000],
    ['053150000000', 'Köln', 'G', 'Stadt', '05315', 1000000, 40000],
    ['053160000000', 'Kölner Hof', 'G', 'Gemeinde', '05315', 10, 100],
    ['053170000000', 'Alt-Köln', 'G', 'Gemeinde', '05315', 50000, 100],
  ],
};

describe('parseGebiete', () => {
  const idx = parseGebiete(fixture);
  it('parst und sortiert nach ARS', () => {
    expect(idx.liste).toHaveLength(10);
    const ars = idx.liste.map((g) => g.ars);
    expect(ars).toEqual([...ars].sort());
    expect(idx.nachArs.get('05315')?.ebene).toBe('kreis');
    expect(idx.nachArs.get('03')?.parent).toBeUndefined();
  });
  it('lehnt falsche Daten ab', () => {
    expect(() => parseGebiete({ ...fixture, zeilen: [['x', 'a', 'Q', 'b', null, 1, 1]] })).toThrow();
  });
  it('vorfahren, Land zuerst', () => {
    expect(idx.vorfahren('033615401002').map((g) => g.ars)).toEqual(['03', '03361', '033615401']);
    expect(idx.vorfahren('03')).toEqual([]);
  });
  it('kinder und gemeindenIn', () => {
    expect(idx.kinder('03361').map((g) => g.ars)).toEqual(['033610001001', '033615401']);
    expect(idx.gemeindenIn('03').map((g) => g.ars)).toEqual(['033610001001', '033615401002']);
    expect(idx.gemeindenIn('033615401').map((g) => g.ars)).toEqual(['033615401002']);
    expect(idx.gemeindenIn('033610001001')).toEqual([]);
  });
});

describe('suche', () => {
  const idx = parseGebiete(fixture);
  it('suchschluessel', () => {
    expect(suchschluessel('  Köln-Dorf (Test)  ')).toBe('koeln dorf test');
    expect(suchschluessel('Straße')).toBe('strasse');
  });
  it('Umlaut und Grundbuchstabe finden Köln', () => {
    expect(suche(idx, 'köln', { ebene: 'kreis' })[0]?.ars).toBe('05315');
    expect(suche(idx, 'koln', { ebene: 'kreis' })[0]?.ars).toBe('05315');
    expect(suche(idx, 'koeln', { ebene: 'kreis' })[0]?.ars).toBe('05315');
  });
  it('Präfix vor Teilstring, dann Einwohner', () => {
    const r = suche(idx, 'köln', { ebene: 'gemeinde' }).map((g) => g.ars);
    expect(r).toEqual(['053150000000', '033615401002', '053160000000', '053170000000']);
  });
  it('limit und leere Eingabe', () => {
    expect(suche(idx, 'köln', { limit: 2 })).toHaveLength(2);
    expect(suche(idx, '  ')).toEqual([]);
  });
});

describe('Kennzahlen', () => {
  it('Dichte gerundet', () => {
    expect(dichteJeQkm({ einwohner: 1000000, flaecheHa: 40000 })).toBe(2500);
    expect(dichteJeQkm({ einwohner: 100, flaecheHa: 300 })).toBe(33);
    expect(dichteJeQkm({ einwohner: 5, flaecheHa: 200 })).toBe(3);
  });
  it('Fläche 0', () => {
    expect(dichteJeQkm({ einwohner: 10, flaecheHa: 0 })).toBe(0);
  });
  it('Herleitung', () => {
    expect(herleitungDichte({ einwohner: 1000, flaecheHa: 250 })).toEqual({
      einwohner: 1000,
      flaecheQkm: 2.5,
      ergebnis: 400,
    });
  });
});
