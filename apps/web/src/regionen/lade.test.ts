import { describe, expect, it } from 'vitest';
import { arsAusSuche } from './ars.ts';
import { type Abruf, ladeRegionen } from './lade.ts';

const GEBIETE = {
  version: 'test-1',
  stand: '2025-12-31',
  felder: ['ars', 'name', 'ebene', 'bez', 'parent', 'einwohner', 'flaecheHa'],
  zeilen: [
    ['04', 'Bremen', 'L', 'Freie Hansestadt', null, 700000, 40000],
    ['04011', 'Bremen', 'K', 'Kreisfreie Stadt', '04', 588000, 32600],
    ['040110000000', 'Bremen', 'G', 'Stadt', '04011', 588000, 32600],
  ],
};

const KARTE = {
  type: 'Topology',
  arcs: [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ],
  ],
  objects: {
    laender: {
      type: 'GeometryCollection',
      geometries: [{ type: 'Polygon', arcs: [[0]], id: '04', properties: { ars: '04', name: 'Bremen' } }],
    },
    kreise: {
      type: 'GeometryCollection',
      geometries: [
        { type: 'Polygon', arcs: [[0]], id: '04011', properties: { ars: '04011', name: 'Bremen' } },
      ],
    },
  },
};

function falscherAbruf(dateien: Record<string, unknown>): { abruf: Abruf; urls: string[] } {
  const urls: string[] = [];
  const abruf: Abruf = async (url) => {
    urls.push(url);
    const inhalt = dateien[url];
    return { ok: inhalt !== undefined, json: async () => inhalt };
  };
  return { abruf, urls };
}

describe('ladeRegionen', () => {
  it('lädt Index, dann Gebiete und Karte der Version', async () => {
    const { abruf, urls } = falscherAbruf({
      '/Immo/geo/index.json': { version: 'test-1' },
      '/Immo/geo/test-1/gebiete.json': GEBIETE,
      '/Immo/geo/test-1/karte.topo.json': KARTE,
    });
    const e = await ladeRegionen('/Immo/', abruf);
    expect(e.art).toBe('ok');
    if (e.art !== 'ok') return;
    expect(e.daten.version).toBe('test-1');
    expect(e.daten.gebiete.liste).toHaveLength(3);
    expect(e.daten.kreise.features[0]?.properties.ars).toBe('04011');
    expect(e.daten.laender.features).toHaveLength(1);
    expect(urls[0]).toBe('/Immo/geo/index.json');
  });

  it('ohne Index ist das Ergebnis leer', async () => {
    const { abruf } = falscherAbruf({});
    expect((await ladeRegionen('/Immo/', abruf)).art).toBe('leer');
  });

  it('weist Versionen mit Pfadzeichen ab', async () => {
    const { abruf, urls } = falscherAbruf({ '/Immo/geo/index.json': { version: '../geheim' } });
    expect((await ladeRegionen('/Immo/', abruf)).art).toBe('leer');
    expect(urls).toHaveLength(1);
  });

  it('meldet fehlende oder kaputte Dateien als Fehler', async () => {
    const fehlt = falscherAbruf({ '/Immo/geo/index.json': { version: 'test-1' } });
    expect((await ladeRegionen('/Immo/', fehlt.abruf)).art).toBe('fehler');

    const kaputt = falscherAbruf({
      '/Immo/geo/index.json': { version: 'test-1' },
      '/Immo/geo/test-1/gebiete.json': { zeilen: 'nein' },
      '/Immo/geo/test-1/karte.topo.json': KARTE,
    });
    const e = await ladeRegionen('/Immo/', kaputt.abruf);
    expect(e.art).toBe('fehler');
    if (e.art === 'fehler') expect(e.meldung).toContain('nicht lesbar');
  });

  it('Netzfehler gelten als nicht vorhanden', async () => {
    const abruf: Abruf = async () => {
      throw new Error('offline');
    };
    expect((await ladeRegionen('/Immo/', abruf)).art).toBe('leer');
  });
});

describe('arsAusSuche', () => {
  it('nimmt Zeichenketten und Zahlen ohne führende Null an', () => {
    expect(arsAusSuche('040110000000')).toBe('040110000000');
    expect(arsAusSuche(40110000000)).toBe('040110000000');
    expect(arsAusSuche(4011)).toBe('04011');
    expect(arsAusSuche(5)).toBe('05');
    expect(arsAusSuche('abc')).toBeUndefined();
    expect(arsAusSuche('1234567890123')).toBeUndefined();
    expect(arsAusSuche(undefined)).toBeUndefined();
  });
});
