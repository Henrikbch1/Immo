import { neuesSpiel, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import {
  einheitKurz,
  einheitName,
  nachNummer,
  objektBeschreibung,
  objektName,
  objektNameMitStand,
  ortsname,
} from './namen.ts';
import { weltDerApp } from './welt.ts';

const basis = neuesSpiel({ profilId: 'S5', seed: '00112233445566778899aabbccddeeff', welt: weltDerApp() });
const o1 = basis.objekte.O1 as NonNullable<Spielstand['objekte']['O1']>;
const e1 = basis.einheiten.E1 as NonNullable<Spielstand['einheiten']['E1']>;
const mit = (objekte: Spielstand['objekte'], einheiten: Spielstand['einheiten']): Spielstand => ({
  ...basis,
  objekte,
  einheiten,
});

describe('Namen von Objekten und Einheiten (U-06)', () => {
  it('Wohnung mit Ort und Fläche, keine Kennung', () => {
    const name = objektName(basis, 'O1');
    expect(name).toMatch(/^Wohnung Bremen, \d+ m²$/);
    expect(einheitName(basis, 'E1')).toBe(name);
    expect(einheitKurz('E1')).toBe('Wohnung');
    expect(objektBeschreibung(basis, 'O1')).toMatch(/^Eigentumswohnung, [\d,]+\sm², Baujahr \d{4}$/);
    expect(['O10', 'O2', 'O1'].sort(nachNummer)).toEqual(['O1', 'O2', 'O10']);
  });

  it('Haus mit Zahl der Einheiten, Einheit mit Nummer', () => {
    const s = mit(
      { O2: { ...o1, id: 'O2', art: 'MFH' } },
      { 'E2-1': { ...e1, id: 'E2-1', objektId: 'O2' }, 'E2-2': { ...e1, id: 'E2-2', objektId: 'O2' } },
    );
    expect(objektName(s, 'O2')).toBe('Haus Bremen, 2 Einheiten');
    expect(einheitName(s, 'E2-2')).toBe('Einheit 2, Haus Bremen, 2 Einheiten');
  });

  it('gleiche Namen bekommen ihre Nummer, verkaufte Objekte zählen mit und bleiben benannt', () => {
    const s = mit({ O1: o1, O2: { ...o1, id: 'O2' } }, { E1: e1, E2: { ...e1, id: 'E2', objektId: 'O2' } });
    expect(objektName(s, 'O1')).toMatch(/, Nr\. 1$/);
    expect(objektName(s, 'O2')).toMatch(/, Nr\. 2$/);
    const verkauft: Spielstand = {
      ...basis,
      objekte: {},
      einheiten: {},
      verkauf: {
        ...basis.verkauf,
        vollzogen: { O1: { objektId: 'O1', objekt: o1, einheiten: [e1] } as never },
      },
    };
    expect(objektNameMitStand(verkauft, 'O1')).toMatch(/^Wohnung Bremen, \d+ m² \(verkauft\)$/);
    expect(objektName(basis, 'O99')).toBe('Unbekanntes Objekt');
  });

  it('Ortsnamen ohne „Stadt“ und ohne Klammern', () => {
    for (const r of weltDerApp().regionen) expect(ortsname(r.id)).not.toMatch(/^Stadt |\(/);
  });
});
