import { cents, monthIndex, pw } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { mitLeererEinheit } from './testHilfe.ts';
import { einzugMoeglich, einzugVergleich, steuerfreiAb, zuhauseAnsicht } from './wohnen.ts';

describe('Selbst einziehen (Z29 T4)', () => {
  it('stellt die gesparte Miete der entgangenen gegenüber', () => {
    const s = mitLeererEinheit();
    const v = einzugVergleich(s, {
      einheit: { id: 'E1' },
      grenze: { vergleichsmieteCent: cents(40_000) },
    });
    expect(v.gespartCent).toBe(s.spieler.finanzen.wohnkostenMonatCent);
    expect(v.nebenkostenCent).toBeGreaterThan(0);
    expect(v.saldoCent).toBe(v.gespartCent - 40_000 - v.nebenkostenCent);
    expect(v.gespartAb).toBe(s.uhr.monat + pw('player.umzug.frist'));
  });

  it('steuerfrei: seit der Übergabe sofort, sonst ab Januar des zweiten Jahres nach dem Einzug', () => {
    expect(steuerfreiAb(monthIndex(2027, 6), monthIndex(2027, 6))).toBe(monthIndex(2027, 6));
    expect(steuerfreiAb(monthIndex(2027, 12), monthIndex(2027, 6))).toBe(monthIndex(2029, 1));
    expect(steuerfreiAb(monthIndex(2028, 1), monthIndex(2027, 6))).toBe(monthIndex(2030, 1));
  });

  it('nur Wohnungen, kein Haus; ohne Einzug gibt es kein Zuhause', () => {
    const s = mitLeererEinheit();
    const o = s.objekte.O1;
    if (!o) throw new Error('kein Objekt');
    expect(einzugMoeglich(s, { objektId: 'O1' })).toBe(true);
    expect(einzugMoeglich({ ...s, objekte: { O1: { ...o, art: 'MFH' } } }, { objektId: 'O1' })).toBe(false);
    expect(zuhauseAnsicht(s, { objektId: 'O1' })).toBeNull();
  });
});
