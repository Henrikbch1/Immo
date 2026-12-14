import { describe, expect, it } from 'vitest';
import { grestParameter, kaufnebenkosten } from '../kalkulation/kalkulation.ts';
import { cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { abdeckung, grestAbdeckungAb, jahrgangLuecken, jahrgangVon } from './jahrgang.ts';

const m = (j: number, mo: number) => monthIndex(j, mo);

describe('Rechtsjahrgänge (Z19 T3, INV-28)', () => {
  it('Grunderwerbsteuer stichtagsgenau: Kontrollpunkte je Land', () => {
    expect(pw(grestParameter('NW', m(2014, 12)))).toBe(500);
    expect(pw(grestParameter('NW', m(2015, 1)))).toBe(650);
    expect(pw(grestParameter('HB', m(2013, 12)))).toBe(450);
    expect(pw(grestParameter('HB', m(2021, 7)))).toBe(500);
    expect(pw(grestParameter('HB', m(2025, 6)))).toBe(500);
    expect(pw(grestParameter('HB', m(2025, 7)))).toBe(550);
    expect(pw(grestParameter('NI', m(2013, 6)))).toBe(450);
    expect(pw(grestParameter('NI', m(2014, 1)))).toBe(500);
    // Ohne Monat gilt der aktuelle Satz (freies Spiel unverändert).
    expect(grestParameter('HB')).toBe('knk.grest.HB');
  });

  it('die Kaufnebenkosten rechnen mit dem Satz des Erwerbsmonats', () => {
    const k = (monat: number) =>
      kaufnebenkosten({ kaufpreis: cents(20_000_000), bundesland: 'NW', monat: monat as never }).grest.wert;
    expect(k(m(2014, 6))).toBe(1_000_000);
    expect(k(m(2015, 6))).toBe(1_300_000);
  });

  it('Abdeckung: GrESt der Spielländer lückenlos ab 2012, Steuertarif und Mietrecht erst ab 2026', () => {
    expect(grestAbdeckungAb()).toBe(m(2012, 1));
    const ab = Object.fromEntries(abdeckung().map((a) => [a.bereich, a.ab]));
    expect(ab.EST_TARIF).toBe(m(2026, 1));
    expect(ab.BANKPROFIL).toBe(m(2021, 1));
  });

  it('Lücken: ohne Ersatz jeder fehlende Bereich, mit erklärtem Ersatz keiner', () => {
    expect(jahrgangLuecken(m(2026, 11))).toEqual([]);
    expect(jahrgangLuecken(m(2021, 7)).map((l) => l.bereich)).toEqual(['EST_TARIF', 'MIETRECHT']);
    expect(jahrgangLuecken(m(2012, 1)).map((l) => l.bereich)).toEqual([
      'EST_TARIF',
      'MIETRECHT',
      'BANKPROFIL',
    ]);
    expect(jahrgangLuecken(m(2011, 6)).map((l) => l.bereich)).toContain('GREST');
    const ersatz = ['EST_TARIF', 'MIETRECHT', 'BANKPROFIL'].map((bereich) => ({
      bereich: bereich as 'EST_TARIF',
      durch: 'DE-2026',
      luecke: 'LR-22',
      text: 'erklärter Ersatz',
    }));
    expect(jahrgangLuecken(m(2012, 1), ersatz)).toEqual([]);
    expect(jahrgangVon(m(2021, 7))).toBe('DE-2021');
  });
});
