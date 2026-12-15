import { HISTORISCHE_SZENARIEN, MARKTREIHEN, szenarioPerId } from '@immo/data';
import {
  grestParameter,
  monatsSchluessel,
  monatsSchritt,
  monthIndex,
  pw,
  type Spielstand,
  SzenarioFehler,
  spielstandHash,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { historischesSpiel, marktreihenFuerKern } from './marktreihen.ts';
import { weltDerApp } from './welt.ts';

const SEED = '0123456789abcdef0123456789abcdef';
const zins = Object.fromEntries(MARKTREIHEN.bauzins10.punkte);
const schluessel = (s: Spielstand) => monatsSchluessel(s.uhr.monat);

describe('Historische Szenarien mit echten Reihen (Z19)', () => {
  it('H2 und H4 starten mit den Reihen der App-Welt', () => {
    expect(HISTORISCHE_SZENARIEN.map((s) => s.id)).toEqual(['h2-niedrigzins', 'h4-zinswende']);
    for (const sz of HISTORISCHE_SZENARIEN)
      expect(() => historischesSpiel(sz, weltDerApp(), SEED)).not.toThrow();
  });

  it('H4: der Bauzins im Spiel entspricht der Bundesbank-Reihe in jedem Monat (12 Monate)', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    let s = historischesSpiel(sz, weltDerApp(), SEED);
    expect(s.uhr.monat).toBe(monthIndex(2021, 7));
    expect(s.makro?.bauzins10Bp).toBe(zins['2021-07']);
    for (let i = 0; i < 12; i++) {
      s = monatsSchritt(s, weltDerApp());
      expect(s.makro?.bauzins10Bp, schluessel(s)).toBe(zins[schluessel(s)]);
    }
    expect(s.makro?.bauzins10Bp).toBe(zins['2022-07']);
  });

  it('H4: damals geltender Grunderwerbsteuersatz in Bremen (5,0 % statt heute 5,5 %)', () => {
    expect(pw(grestParameter('HB', monthIndex(2021, 7)))).toBe(500);
    expect(pw(grestParameter('HB'))).toBe(550);
  });

  it('Hash je Szenario mit echten Reihen (Golden, 12 Monate H4)', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    let s = historischesSpiel(sz, weltDerApp(), SEED);
    for (let i = 0; i < 12; i++) s = monatsSchritt(s, weltDerApp());
    // Z21: neuer Hash, weil die Szenariodatei H4 jetzt `bewertung.raster` trägt (`meta.szenario.hash`); der Lauf ist unverändert.
    expect(spielstandHash(s)).toBe('86d280830aa01a0714ccf0eb477ae4e060479121d3a38f947db2f9e23887ed22');
  });

  it('ohne Reihen im Datenpaket: Leerzustand mit Grund statt Start', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    expect(marktreihenFuerKern({ vpi: MARKTREIHEN.vpi })).toBeNull();
    const { marktreihen: _, ...ohne } = weltDerApp();
    try {
      historischesSpiel(sz, ohne, SEED);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(SzenarioFehler);
      expect((e as SzenarioFehler).code).toBe('DATEN');
      expect((e as SzenarioFehler).details).toContain(
        'Bauzins (Zinsbindung über 10 Jahre): keine Reihe im Datenpaket',
      );
    }
  });
});
