import { HISTORISCHE_SZENARIEN, szenarioPerId } from '@immo/data';
import { type MonthIndex, monatsSchritt, monthIndex, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { historischesSpiel } from '../../spiel/marktreihen.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import {
  auswertungAmEnde,
  entscheidungen,
  marktVerlauf,
  startbarkeit,
  szenarioKarten,
  zeitraumText,
} from './ansicht.ts';

const SEED = '0123456789abcdef0123456789abcdef';
const h4 = () => {
  const sz = szenarioPerId('h4-zinswende');
  if (!sz) throw new Error('H4 fehlt');
  return sz;
};

describe('Szenario-Ansicht (Z19 T6, T7)', () => {
  it('Liste: H2 und H4 mit Zeitraum, Phase, Lernzielen und startbar', () => {
    const karten = szenarioKarten(HISTORISCHE_SZENARIEN, weltDerApp(), 'h4-zinswende');
    expect(karten.map((k) => k.id)).toEqual(['h2-niedrigzins', 'h4-zinswende']);
    expect(karten[0]?.zeitraum).toEqual({ von: '2012', bis: '2021' });
    expect(karten[1]?.zeitraum.von).toContain('2021');
    expect(karten.every((k) => k.startbar.startbar && k.lernziele.length > 0 && k.phase.length > 0)).toBe(true);
    expect(karten.map((k) => k.laeuft)).toEqual([false, true]);
    expect(karten[0]?.datenstand).toMatch(/^Reihen der Deutschen Bundesbank, Stand \d\d\.\d\d\.\d{4}$/);
  });

  it('Leerzustand ohne Reihen: Grund und Lücken je Reihe', () => {
    const { marktreihen: _, ...ohne } = weltDerApp();
    const s = startbarkeit(h4(), ohne);
    expect(s.startbar).toBe(false);
    if (s.startbar) return;
    expect(s.grund).toBe('Es fehlen Marktdaten für den Zeitraum.');
    expect(s.details.length).toBeGreaterThan(0);
  });

  it('Zeitraum genau, wenn das Szenario nicht im Januar beginnt', () => {
    expect(zeitraumText({ start: '2012-01', ende: '2021-12' })).toEqual({ von: '2012', bis: '2021' });
    expect(zeitraumText({ start: '2021-07', ende: '2025-10' }).bis).toContain('2025');
  });

  it('Marktverlauf zeigt nur Werte bis zum Spielmonat (INV-37), Auswertung erst am Ende', () => {
    const welt = weltDerApp();
    const reihen = welt.marktreihen;
    if (!reihen) throw new Error('Reihen fehlen');
    let s = historischesSpiel(h4(), welt, SEED);
    for (let i = 0; i < 7; i++) s = monatsSchritt(s, welt);
    const v = marktVerlauf(s, h4(), reihen);
    expect(v.bis).toBe(s.uhr.monat);
    expect(v.zins).toHaveLength(8);
    expect(v.zins.at(-1)?.monat).toBe(s.uhr.monat);
    expect(v.zins.at(-1)?.wert).toBe(s.makro?.bauzins10Bp);
    // Quartalswerte: keine Interpolation über eine Stützstelle hinaus, die noch in der Zukunft liegt.
    expect(v.preis.every((p) => p.monat <= s.uhr.monat)).toBe(true);
    expect(v.preis[0]?.wert).toBe(10_000);
    expect(v.vollstaendig).toBe(false);
    expect(auswertungAmEnde(s, h4())).toBeNull();
    const amEnde = { ...s, uhr: { ...s.uhr, monat: monthIndex(2025, 10) } } as Spielstand;
    expect(auswertungAmEnde(amEnde, h4())?.lehren.length).toBeGreaterThan(1);
    expect(marktVerlauf(amEnde, h4(), reihen).vollstaendig).toBe(true);
  });

  it('Entscheidungen: Kauf, Darlehen mit Bindung und Anschluss im Zeitraum, sortiert', () => {
    const m = (j: number, mo: number) => monthIndex(j, mo) as MonthIndex;
    const s = {
      objekte: { o1: { nlw: m(2022, 3) }, o2: { nlw: m(2030, 1) } },
      darlehen: {
        d1: { auszahlung: m(2022, 2), bindungJahre: 15 },
        d2: { auszahlung: m(2021, 9), vereinbart: m(2024, 9), bindungJahre: 10 },
        d3: {},
      },
    } as unknown as Spielstand;
    const e = entscheidungen(s, m(2021, 7), m(2025, 10));
    expect(e.map((x) => x.art)).toEqual(['DARLEHEN', 'DARLEHEN', 'KAUF', 'ANSCHLUSS']);
    expect(e[1]?.text).toContain('15 Jahre fest');
  });
});
