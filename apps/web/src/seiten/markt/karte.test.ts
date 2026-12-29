import { describe, expect, it } from 'vitest';
import type { RegionZeile } from '../marktanalyse/ansicht.ts';
import { KARTEN_WERTE, kartenZelle, legende, PREIS_GRENZEN, RENDITE_GRENZEN } from './karte.ts';

const zeile = (x: Partial<RegionZeile>): RegionZeile => ({
  id: 'R01',
  name: 'Ort',
  land: 'HB',
  anzahl: 12,
  preisJeM2Cent: 250_000,
  mieteJeM2Cent: 900,
  renditeBp: 449,
  dauer: 2,
  gesenktBp: 3_000,
  trendBp: null,
  ...x,
});

describe('Karte im Markt', () => {
  it('Grenze gehört zur oberen Klasse, die Legende nennt dieselben Grenzen', () => {
    expect(kartenZelle('preis', zeile({}), 20).klasse).toBe(3);
    expect(kartenZelle('preis', zeile({ preisJeM2Cent: 249_999 }), 20).klasse).toBe(2);
    expect(kartenZelle('rendite', zeile({}), 20).klasse).toBe(2);
    expect(kartenZelle('rendite', zeile({ renditeBp: RENDITE_GRENZEN[3] }), 20).klasse).toBe(5);
    expect(legende('preis', 20).map((l) => l.klasse)).toEqual([1, 2, 3, 4, 5]);
    expect(legende('preis', 20)[2]?.text).toBe('2.500\u00a0€ bis unter 3.500\u00a0€');
    expect(legende('rendite', 20)[0]?.text).toBe('unter 4,0\u00a0%');
    expect([...PREIS_GRENZEN].sort((a, b) => a - b)).toEqual([...PREIS_GRENZEN]);
  });

  it('ohne genug Angebote gibt es keine Farbe und keinen Wert', () => {
    const z = zeile({ preisJeM2Cent: null, renditeBp: null });
    expect(kartenZelle('preis', z, 20)).toEqual({ klasse: 0, text: 'zu wenige', lang: 'zu wenige Angebote' });
    expect(kartenZelle('anzahl', { ...z, anzahl: 1 }, 20).lang).toBe('1 Angebot');
    expect(legende('anzahl', 0)).toEqual([]);
  });

  it('keine Gedankenstriche, keine Mittelpunkte', () => {
    expect(JSON.stringify([KARTEN_WERTE, legende('anzahl', 30), legende('rendite', 30)])).not.toMatch(
      /[–—]| · /,
    );
  });
});
