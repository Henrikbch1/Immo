import { jahrVon, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { imJanuar } from '../abrechnung/testHilfe.ts';
import { abschlussAnsicht, abschlussHinweis, jahresabschlussSucheAus, standardJahr } from './ansicht.ts';

const januar: Spielstand = imJanuar();
const jahr = jahrVon(januar.uhr.monat) - 1;

describe('Jahresabschluss: Ansicht', () => {
  it('der Januar nach dem ersten Jahr hat einen bereiten Abschluss mit Pflichten', () => {
    expect(standardJahr(januar)).toBe(jahr);
    const a = abschlussAnsicht(januar, jahr);
    expect(a).not.toBeNull();
    expect(a?.pflichten.length).toBeGreaterThan(0);
    expect(a?.pflichten.some((p) => p.ziel.typ === 'steuer')).toBe(true);
    expect(a?.pflichten.some((p) => p.ziel.typ === 'abrechnung')).toBe(true);
    expect(a?.offen).toBe(a?.pflichten.length);
    expect(a?.vermoegenText).toMatch(/€/);
  });

  it('die Steuervorschau nennt die Wirkung in Worten und kennt den Zustand', () => {
    const s = abschlussAnsicht(januar, jahr)?.steuer;
    expect(s?.offen).toBe(true);
    expect(s?.wirkungText).toMatch(/Nachzahlung|Erstattung|Keine Steuer/);
    expect(s?.statusText).toMatch(/^Abgabe bis Ende /);
  });

  it('Zeitleiste: im Bereitschaftsmonat „Jahresabschluss bereit“, später die Zahl offener Pflichten', () => {
    expect(abschlussHinweis(januar)?.text).toBe('Jahresabschluss bereit');
    const spaeter: Spielstand = { ...januar, uhr: { ...januar.uhr, monat: (januar.uhr.monat + 1) as never } };
    expect(abschlussHinweis(spaeter)?.text).toMatch(/^\d+ Pflichten? offen$/);
  });

  it('ein unbekanntes Jahr hat keine Ansicht; die Suche nimmt nur sinnvolle Jahre', () => {
    expect(abschlussAnsicht(januar, 1999)).toBeNull();
    expect(jahresabschlussSucheAus({ jahr: '2027' })).toEqual({ jahr: 2027 });
    expect(jahresabschlussSucheAus({ jahr: 'abc' })).toEqual({});
    expect(jahresabschlussSucheAus({ jahr: '5' })).toEqual({});
  });

  it('keine Gedankenstriche und Mittelpunkte in den Texten', () => {
    const a = abschlussAnsicht(januar, jahr);
    expect(JSON.stringify(a)).not.toMatch(/[–—]| · /);
  });
});
