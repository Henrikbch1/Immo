import { readFileSync } from 'node:fs';
import { mietrechtFuerGebiet } from '@immo/data';
import { BKG_VERMERK, type Gebiet, parseGebiete } from '@immo/geo';
import { describe, expect, it } from 'vitest';
import { DICHTEKLASSEN_TEXT, dichteklasse, formatDichte, formatFlaecheQkm } from './dichte.ts';
import { grunderwerbsteuer, hebesatzSpanne, heuteIso, realsteuerDesLandes, statusAusDaten } from './land.ts';
import {
  type MietrechtAnzeige,
  mietpreisbremseJeGebiet,
  mietpreisbremseJeGemeinde,
  mietrechtAnzeige,
  mpbKreisStatus,
  mpbTabellenText,
} from './mietrecht.ts';
import {
  baueZeilen,
  filtereZeilen,
  type GebietZeile,
  naechsteSortierung,
  sortiereZeilen,
} from './tabelle.ts';
import { vermerkTeile } from './vermerk.ts';

const STICHTAG = '2026-11-29';
const geoDir = new URL('../../public/geo/', import.meta.url);
const version = (JSON.parse(readFileSync(new URL('index.json', geoDir), 'utf8')) as { version: string })
  .version;
const index = parseGebiete(JSON.parse(readFileSync(new URL(`${version}/gebiete.json`, geoDir), 'utf8')));

function gebiet(ars: string): Gebiet {
  const g = index.nachArs.get(ars);
  if (!g) throw new Error(`Gebiet ${ars} fehlt`);
  return g;
}

function wert(a: MietrechtAnzeige, thema: string): string | undefined {
  return a.zeilen.find((z) => z.thema === thema)?.wert;
}

describe('Dichteklassen', () => {
  it('ordnet feste Grenzen der oberen Klasse zu', () => {
    expect(dichteklasse(0)).toBe(0);
    expect(dichteklasse(99)).toBe(0);
    expect(dichteklasse(100)).toBe(1);
    expect(dichteklasse(499)).toBe(2);
    expect(dichteklasse(500)).toBe(3);
    expect(dichteklasse(1500)).toBe(4);
    expect(dichteklasse(4800)).toBe(4);
  });
  it('Legende hat fünf Texte ohne Gedankenstrich', () => {
    expect(DICHTEKLASSEN_TEXT).toHaveLength(5);
    expect(DICHTEKLASSEN_TEXT[4]).toBe('ab 1.500 Einwohner je km²');
    for (const t of DICHTEKLASSEN_TEXT) expect(t).not.toMatch(/[–—]/);
  });
  it('formatiert Dichte und Fläche mit geschütztem Leerzeichen', () => {
    expect(formatDichte(1804)).toBe('1.804 Einwohner je km²');
    expect(formatFlaecheQkm(32617)).toBe('326,17 km²');
  });
});

describe('Mietrecht-Anzeige zum Stichtag 2026-11-29', () => {
  const anzeige = (ars: string) => mietrechtAnzeige(index, gebiet(ars), STICHTAG);

  it('Stadt Bremen: Mietpreisbremse ja, Kappung 15 %', () => {
    const a = anzeige('040110000000');
    expect(a.ungeprueft).toBe(false);
    expect(wert(a, 'mietpreisbremse')).toBe('ja');
    expect(wert(a, 'kappungsgrenze')).toBe('15 %');
  });
  it('Bremerhaven: nein, 20 %', () => {
    const a = anzeige('040120000000');
    expect(wert(a, 'mietpreisbremse')).toBe('nein');
    expect(wert(a, 'kappungsgrenze')).toBe('20 %');
  });
  it('Delmenhorst: nein, 20 %', () => {
    const a = anzeige('034010000000');
    expect(wert(a, 'mietpreisbremse')).toBe('nein');
    expect(wert(a, 'kappungsgrenze')).toBe('20 %');
  });
  it('Achim: ja, 15 %', () => {
    const a = anzeige('033610001001');
    expect(wert(a, 'mietpreisbremse')).toBe('ja');
    expect(wert(a, 'kappungsgrenze')).toBe('15 %');
  });
  it('Köln: ja und Zweckentfremdung mit Hinweis', () => {
    const a = anzeige('053150000000');
    expect(wert(a, 'mietpreisbremse')).toBe('ja');
    const z = a.zeilen.find((x) => x.thema === 'zweckentfremdung');
    expect(z?.wert).toBe('ja');
    expect(z?.grundlage).not.toBe('');
  });
  it('München: Landesverordnung erfasst, Mietpreisbremse ja, 15 %', () => {
    const a = anzeige('091620000000');
    expect(a.zeilen.find((r) => r.thema === 'mietpreisbremse')?.abdeckung).toBe('erfasst');
    expect(wert(a, 'mietpreisbremse')).toBe('ja');
    expect(wert(a, 'kappungsgrenze')).toBe('15\u00a0%');
    for (const z of a.zeilen) expect(z.wert).not.toBe('nicht erfasst');
  });
  it('Saarbrücken: nein, nie „nicht erfasst“', () => {
    const a = anzeige('100410100100');
    expect(wert(a, 'mietpreisbremse')).toBe('nein');
    for (const z of a.zeilen) expect(z.wert).not.toBe('nicht erfasst');
  });
  it('Magdeburg: nein', () => {
    const a = anzeige('150030000000');
    expect(wert(a, 'mietpreisbremse')).toBe('nein');
    for (const z of a.zeilen) expect(z.wert).not.toBe('nicht erfasst');
  });
  it('Potsdam: ungeprüfte Sperrfrist zeigt Bundeswert, geschätzt, mit Hinweis', () => {
    const a = anzeige('120540000000');
    const z = a.zeilen.find((r) => r.thema === 'kuendigungssperrfrist');
    expect(z?.abdeckung).toBe('ungeprueft');
    expect(z?.wert).toBe('3\u00a0Jahre nach Bundesrecht');
    expect(z?.geschaetzt).toBe(true);
    expect(z?.hinweis).toBe('Landesverordnung noch nicht geprüft.');
    expect(a.ungeprueft).toBe(true);
    expect(a.hinweis).toContain('geschätzt');
  });
  it('kreisfreie Stadt als Kreis zeigt die Gemeinde', () => {
    expect(wert(anzeige('04011'), 'mietpreisbremse')).toBe('ja');
  });
  it('Kreis zeigt Anteil und Beispiele, passend zu mietrechtFuerGebiet', () => {
    const kreis = gebiet('03361'); // Landkreis Verden (mit Achim)
    const a = mietrechtAnzeige(index, kreis, STICHTAG);
    const ars = index.gemeindenIn(kreis.ars).map((g) => g.ars);
    const ref = mietrechtFuerGebiet(ars, STICHTAG).mietpreisbremse;
    const z = a.zeilen.find((x) => x.thema === 'mietpreisbremse');
    expect(z?.wert).toContain(`${ref.betroffen} von ${ref.gesamt} Gemeinden`);
    expect(z?.hinweis).toContain('Achim');
  });
  it('Gültigkeit ohne bekannten Beginn zeigt kein Datum ab', () => {
    for (const ars of ['040110000000', '053150000000', '091620000000']) {
      for (const z of anzeige(ars).zeilen) expect(z.gueltig).not.toContain('01.01.0001');
    }
  });
  it('keine Gedankenstriche in den Anzeigetexten', () => {
    for (const ars of ['040110000000', '03361', '05', '091620000000']) {
      for (const z of anzeige(ars).zeilen) expect(`${z.wert} ${z.gueltig}`).not.toMatch(/[–—]/);
    }
  });
});

describe('Mietpreisbremse je Kreis und Tabelle', () => {
  const mpb = mietpreisbremseJeGemeinde(index.liste, STICHTAG);
  const anteile = mietpreisbremseJeGebiet(index.liste, mpb);

  it('Kreisstatus', () => {
    expect(mpbKreisStatus('04011', anteile)).toBe('ganz');
    expect(mpbKreisStatus('04012', anteile)).toBe('keine');
    expect(mpbKreisStatus('03361', anteile)).toBe('teilweise');
    expect(mpbKreisStatus('09162', anteile)).toBe('ganz');
    expect(mpbKreisStatus('10041', anteile)).toBe('keine');
  });
  it('Tabellentexte', () => {
    expect(mpbTabellenText(gebiet('040110000000'), mpb, anteile)).toBe('ja');
    expect(mpbTabellenText(gebiet('040120000000'), mpb, anteile)).toBe('nein');
    expect(mpbTabellenText(gebiet('091620000000'), mpb, anteile)).toBe('ja');
    expect(mpbTabellenText(gebiet('100410100100'), mpb, anteile)).toBe('nein');
    expect(mpbTabellenText(gebiet('04'), mpb, anteile)).toBe('1 von 2');
  });
});

describe('Tabellensortierung und Filter', () => {
  const zeilen = baueZeilen(index.liste, mietpreisbremseJeGemeinde(index.liste, STICHTAG), new Map());
  const laender = zeilen.filter((z) => z.gebiet.ebene === 'land');

  it('sortiert nach Name auf- und absteigend', () => {
    const auf = sortiereZeilen(laender, { schluessel: 'name', richtung: 'auf' });
    expect(auf[0]?.gebiet.name).toBe('Baden-Württemberg');
    expect(auf.at(-1)?.gebiet.name).toBe('Thüringen');
    const ab = sortiereZeilen(laender, { schluessel: 'name', richtung: 'ab' });
    expect(ab[0]?.gebiet.name).toBe('Thüringen');
  });
  it('sortiert nach Einwohnern, Fläche und Dichte', () => {
    expect(sortiereZeilen(laender, { schluessel: 'einwohner', richtung: 'ab' })[0]?.gebiet.ars).toBe('05');
    expect(sortiereZeilen(laender, { schluessel: 'flaeche', richtung: 'ab' })[0]?.gebiet.ars).toBe('09');
    expect(sortiereZeilen(laender, { schluessel: 'dichte', richtung: 'ab' })[0]?.gebiet.ars).toBe('11');
    expect(sortiereZeilen(laender, { schluessel: 'dichte', richtung: 'auf' })[0]?.gebiet.ars).toBe('13');
  });
  it('ist stabil über die ARS und verändert die Eingabe nicht', () => {
    const z = (ars: string, name: string): GebietZeile => ({
      gebiet: { ars, name, ebene: 'gemeinde', bez: '', einwohner: 1, flaecheHa: 1 },
      dichte: 100,
      mpb: '',
      mieteCent: 0,
      referenz: false,
    });
    const eingabe = [z('2', 'Au'), z('1', 'Au')];
    expect(
      sortiereZeilen(eingabe, { schluessel: 'dichte', richtung: 'ab' }).map((x) => x.gebiet.ars),
    ).toEqual(['1', '2']);
    expect(eingabe[0]?.gebiet.ars).toBe('2');
  });
  it('nächster Sortierzustand', () => {
    expect(naechsteSortierung(undefined, 'name')).toEqual({ schluessel: 'name', richtung: 'auf' });
    expect(naechsteSortierung(undefined, 'dichte')).toEqual({ schluessel: 'dichte', richtung: 'ab' });
    expect(naechsteSortierung({ schluessel: 'dichte', richtung: 'ab' }, 'dichte').richtung).toBe('auf');
  });
  it('filtert nach Suche, Ebene und Referenzregionen', () => {
    const nachArs = new Map(zeilen.map((z) => [z.gebiet.ars, z]));
    const suche = index.suche;
    const alle = filtereZeilen(zeilen, nachArs, suche, { suche: '', ebene: 'alle', nurReferenz: false });
    expect(alle).toHaveLength(index.liste.length);
    const bremen = filtereZeilen(zeilen, nachArs, suche, {
      suche: 'Bremen',
      ebene: 'gemeinde',
      nurReferenz: false,
    });
    expect(bremen[0]?.gebiet.ars).toBe('040110000000');
    const ref = filtereZeilen(zeilen, nachArs, suche, { suche: '', ebene: 'kreis', nurReferenz: true });
    expect(ref.map((z) => z.gebiet.ars)).toContain('05315');
    expect(ref.every((z) => z.referenz && z.gebiet.ebene === 'kreis')).toBe(true);
  });
});

describe('Landeswerte und Vermerk', () => {
  it('Grunderwerbsteuer und Hebesatz-Spanne', () => {
    expect(grunderwerbsteuer('053150000000')?.wert).toBe(650);
    expect(grunderwerbsteuer('09')?.id).toBe('knk.grest.BY');
    expect(hebesatzSpanne('03361')?.spanne).toBeDefined();
    expect(hebesatzSpanne('09162')).toBeUndefined();
    expect(realsteuerDesLandes('09162')?.gewerbesteuer.wert).toBeGreaterThan(0);
    expect(realsteuerDesLandes('09162')?.grundsteuerB.status).toBe('GESCHAETZT');
    expect(statusAusDaten('GESCHAETZT')).toBe('GESCHÄTZT');
  });
  it('heutiges Datum als ISO', () => {
    expect(heuteIso(new Date(2026, 10, 29, 23, 30))).toBe('2026-11-29');
  });
  it('BKG-Vermerk bleibt wörtlich, mit drei Links', () => {
    const teile = vermerkTeile();
    expect(teile.map((t) => t.text).join('')).toBe(BKG_VERMERK);
    expect(teile.filter((t) => t.url).map((t) => t.text)).toEqual([
      'BKG',
      'dl-de/by-2-0',
      'https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf',
    ]);
  });
});
