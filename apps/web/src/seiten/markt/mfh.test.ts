import { aktiveAngebotIds, spielerSicht } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, reichesSpiel, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { anbieterText, filtere, hatFilter, marktSucheAus, zeileAus } from './ansicht.ts';

const welt = weltMit(MPB_GILT);
const s = reichesSpiel(welt);
const sichten = aktiveAngebotIds(s, 'R01').map((id) => spielerSicht(s, id));
const haus = sichten.find((a) => a.objektart === 'MFH');
const wohnung = sichten.find((a) => a.objektart === 'ETW');

describe('Markt mit Mehrfamilienhaus', () => {
  it('Zeile nennt Art und Zahl der Einheiten', () => {
    expect(haus && wohnung).toBeTruthy();
    const z = zeileAus(haus as never, { name: 'Bremen', land: 'HB' });
    expect(z.art).toBe('MFH');
    expect(z.einheiten).toBeGreaterThanOrEqual(3);
    expect(z.titel).toMatch(/^Mehrfamilienhaus, \d Einheiten/);
    expect(zeileAus(wohnung as never, { name: 'Bremen', land: 'HB' }).titel).toMatch(/^Eigentumswohnung/);
  });

  it('Filter Objektart steht in der URL und trennt Häuser und Wohnungen', () => {
    const zeilen = sichten.map((a) => zeileAus(a, { name: 'Bremen', land: 'HB' }));
    expect(marktSucheAus({ art: 'MFH' })).toEqual({ art: 'MFH' });
    expect(marktSucheAus({ art: 'GEWERBE' })).toEqual({});
    expect(hatFilter({ art: 'MFH' })).toBe(true);
    const nurHaus = filtere(zeilen, { art: 'MFH' });
    expect(nurHaus.length).toBeGreaterThan(0);
    expect(nurHaus.every((z) => z.art === 'MFH')).toBe(true);
    expect(filtere(zeilen, { art: 'ETW' }).every((z) => z.art === 'ETW')).toBe(true);
  });

  it('Makler beim Haus: eigener Satz, keine Halbteilung', () => {
    const text = anbieterText('MAKLER', 100_000_000, 'MFH');
    expect(text).toContain('das Haus');
    expect(text).toContain('Halbteilung');
    expect(anbieterText('MAKLER', 100_000_000, 'ETW')).not.toContain('Halbteilung');
  });
});
