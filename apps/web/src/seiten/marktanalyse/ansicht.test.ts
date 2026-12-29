import { neuesSpiel } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { WELT } from '../finanzierung/testHilfe.ts';
import { alleZeilen } from '../markt/zeilen.ts';
import { plattformZeilen, regionZeilen, richtung, sortiereRegionen } from './ansicht.ts';
import { analyseSucheAus } from './suche.ts';

const S = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const MARKT = alleZeilen(S, WELT);
const REGIONEN = regionZeilen(WELT.regionen, MARKT);

describe('Marktanalyse', () => {
  it('jede Region einmal, die Summe der Angebote ist der ganze Markt', () => {
    expect(REGIONEN.map((z) => z.id)).toEqual(WELT.regionen.map((r) => r.id));
    expect(REGIONEN.reduce((n, z) => n + z.anzahl, 0)).toBe(MARKT.length);
  });

  it('Mitte: Die Hälfte der Wohnungen ist höchstens so teuer; unter fünf steht kein Wert', () => {
    for (const z of REGIONEN) {
      const preise = MARKT.filter((m) => m.regionId === z.id && m.art === 'ETW').map((m) => m.preisJeM2Cent);
      if (preise.length < 5) {
        expect(z.preisJeM2Cent).toBeNull();
        continue;
      }
      const darunter = preise.filter((p) => p <= (z.preisJeM2Cent as number)).length;
      expect(Math.abs(darunter - preise.length / 2)).toBeLessThanOrEqual(1);
    }
  });

  it('sortiert nach Rendite absteigend, beim Preis aufsteigend, Regionen ohne Wert am Ende', () => {
    const ohne = { ...(REGIONEN[0] as (typeof REGIONEN)[0]), id: 'X', renditeBp: null, preisJeM2Cent: null };
    const alle = [ohne, ...REGIONEN];
    for (const suche of [{}, { um: true as const }, { sort: 'preis' as const }]) {
      expect(sortiereRegionen(alle, suche).at(-1)?.preisJeM2Cent).toBeNull();
    }
    const r = sortiereRegionen(REGIONEN, {}).flatMap((z) => z.renditeBp ?? []);
    expect(r).toEqual([...r].sort((a, b) => b - a));
    expect([richtung({}), richtung({ um: true }), richtung({ sort: 'preis' })]).toEqual(['ab', 'auf', 'auf']);
  });

  it('Land filtert, Suchparameter werden geprüft', () => {
    const land = REGIONEN[0]?.land as string;
    expect(new Set(sortiereRegionen(REGIONEN, { land }).map((z) => z.land))).toEqual(new Set([land]));
    expect(analyseSucheAus({ land: 'BY', sort: 'preis', um: 'true' })).toEqual({
      land: 'BY',
      sort: 'preis',
      um: true,
    });
    expect(analyseSucheAus({ land: '<b>', sort: 'x', um: 1 })).toEqual({});
  });

  it('Plattformen: nur hier, neu eingestellt und alter Preis sind Teilmengen der Inserate', () => {
    const p = plattformZeilen(MARKT);
    expect(p).toHaveLength(4);
    for (const x of p) {
      expect(x.inserate).toBeGreaterThan(0);
      for (const n of [x.nurHier, x.neuEingestellt, x.alterPreis]) expect(n).toBeLessThanOrEqual(x.inserate);
    }
    expect(p.reduce((n, x) => n + x.nurHier, 0)).toBe(MARKT.filter((z) => z.inserate.length === 1).length);
  });
});
