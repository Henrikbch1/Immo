import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bp } from '../kern/geld.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { ALLE_PARAMETER, pw } from '../parameter/parameter.ts';
import { basiszins, effektivzinsBp, konditionen, staffelParameter } from './konditionen.ts';

const BAUZINS = makroStart(makroParameter()).bauzins10Bp;

describe('Konditionen', () => {
  it('Staffel: jede Stufe liefert ihren Parameter, Grenzen inklusive', () => {
    const faelle: Array<[number, string]> = [
      [0, 'bank.spread.beleihung.bis60'],
      [6_000, 'bank.spread.beleihung.bis60'],
      [6_001, 'bank.spread.beleihung.bis80'],
      [8_000, 'bank.spread.beleihung.bis80'],
      [8_001, 'bank.spread.beleihung.bis90'],
      [9_000, 'bank.spread.beleihung.bis90'],
      [9_001, 'bank.spread.beleihung.bis100'],
      [10_000, 'bank.spread.beleihung.bis100'],
      [10_001, 'bank.spread.beleihung.bis110'],
      [20_000, 'bank.spread.beleihung.bis110'],
    ];
    for (const [auslauf, id] of faelle) expect(staffelParameter(auslauf), String(auslauf)).toBe(id);
    expect(pw('bank.spread.beleihung.bis60')).toBe(-15);
    expect(pw('bank.spread.beleihung.bis110')).toBe(80);
  });

  it('Sollzins = Basis + Staffel + Überpreis + Vollfinanzierung, mit Herleitung und Parameterstatus', () => {
    const k = konditionen({
      basisBp: bp(430),
      beleihungsauslaufBp: 9_500,
      ueberMarktwert: true,
      vollfinanzierung: true,
    });
    expect(k.sollzinsBp).toBe(430 + 45 + 30 + 25);
    expect(k.herleitung.wert).toBe(k.sollzinsBp);
    expect(k.herleitung.herleitung).toHaveLength(4);
    expect(k.herleitung.enthaeltSchaetzung).toBe(true);
    for (const id of k.herleitung.parameter) expect(ALLE_PARAMETER[id].status).toBe('GESCHÄTZT');
  });

  it('Band: typischer Antrag Profil B, 10 Jahre, Makro-Startzustand liegt im Zielband', () => {
    const basis = basiszins(BAUZINS, 10);
    const { sollzinsBp } = konditionen({
      basisBp: basis,
      beleihungsauslaufBp: 7_500,
      ueberMarktwert: false,
      vollfinanzierung: false,
    });
    expect(sollzinsBp).toBeGreaterThanOrEqual(pw('bank.kalibrierung.zielband10j.min'));
    expect(sollzinsBp).toBeLessThanOrEqual(pw('bank.kalibrierung.zielband10j.max'));
    // auch bei 90 % Beleihungsauslauf bleibt der Zins im Band
    const hoeher = konditionen({
      basisBp: basis,
      beleihungsauslaufBp: 9_000,
      ueberMarktwert: false,
      vollfinanzierung: false,
    });
    expect(hoeher.sollzinsBp).toBeLessThanOrEqual(pw('bank.kalibrierung.zielband10j.max'));
  });

  it('Zinsstruktur: längere Bindung ist nicht billiger', () => {
    const z = ([5, 10, 15, 20] as const).map((j) => basiszins(BAUZINS, j));
    expect([...z].sort((a, b) => a - b)).toEqual(z);
    expect(basiszins(BAUZINS, 10)).toBe(BAUZINS);
  });

  it('INV-12 (Property): Sollzins ist monoton nicht fallend in Beleihungsauslauf, Überpreis und Vollfinanzierung', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 14_000 }),
        fc.integer({ min: 0, max: 14_000 }),
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        (a1, a2, u1, u2, v1, v2) => {
          const [lo, hi] = a1 <= a2 ? [a1, a2] : [a2, a1];
          const z = (a: number, u: boolean, v: boolean) =>
            konditionen({ basisBp: bp(430), beleihungsauslaufBp: a, ueberMarktwert: u, vollfinanzierung: v })
              .sollzinsBp;
          expect(z(hi, u1, v1)).toBeGreaterThanOrEqual(z(lo, u1, v1));
          expect(z(lo, u1 || u2, v1)).toBeGreaterThanOrEqual(z(lo, u1, v1));
          expect(z(lo, u1, v1 || v2)).toBeGreaterThanOrEqual(z(lo, u1, v1));
        },
      ),
    );
  });

  it('Effektivzins: Näherung über monatliche Verzinsung, größer als der Sollzins', () => {
    expect(effektivzinsBp(bp(430))).toBe(439); // (1 + 0,043 ÷ 12)^12 − 1 = 4,386 %
    expect(effektivzinsBp(bp(0))).toBe(0);
    for (const s of [300, 450, 800]) expect(effektivzinsBp(bp(s))).toBeGreaterThan(s);
  });
});
