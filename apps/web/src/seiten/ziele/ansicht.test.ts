import { KAPITEL, kapitelSpiel, spieleMusterloesung, ZIEL_VORLAGEN } from '@immo/content';
import type { MonthIndex, Spielstand, Ziel, ZielPrognose } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import {
  auszeichnungZeilen,
  freieVorlagen,
  prognoseText,
  statistiken,
  zielAusVorlage,
  zielWertText,
  zielZeilen,
} from './ansicht.ts';

const welt = weltDerApp();
const k2 = KAPITEL.find((k) => k.id === 'K2');
if (!k2) throw new Error('K2');
const start = kapitelSpiel(k2, welt, 'ff');
const gekauft = spieleMusterloesung(start, welt, k2).stand;
const m = (n: number) => n as MonthIndex;

function mitZielen(s: Spielstand, ziele: Omit<Ziel, 'gesetzt'>[]): Spielstand {
  return {
    ...s,
    wertung: { meilensteine: {}, ...s.wertung, ziele: ziele.map((z) => ({ gesetzt: s.uhr.monat, ...z })) },
  } as Spielstand;
}

describe('Ziele: Texte und Zustände', () => {
  it('Wert je Zielart', () => {
    expect(zielWertText('PRUEFUNGEN', 1)).toBe('1 Prüfung');
    expect(zielWertText('PRUEFUNGEN', 3)).toBe('3 Prüfungen');
    expect(zielWertText('STRESSTEST', 1)).toBe('bestanden');
    expect(zielWertText('STRESSTEST', 0)).toBe('nicht bestanden');
    expect(zielWertText('NETTOVERMOEGEN', 100_000_00)).toMatch(/€$/);
  });

  it('offen, erreicht und verfehlt mit passendem Satz; Stresstest ohne Rechnung offen', () => {
    const jetzt = gekauft.uhr.monat;
    const s = mitZielen(gekauft, [
      { id: 'Z1', art: 'NETTOVERMOEGEN', wert: 1_000_000_000_00, bis: m(jetzt + 24) },
      { id: 'Z2', art: 'PRUEFUNGEN', wert: 0 },
      { id: 'Z3', art: 'CASHFLOW_MONAT', wert: 1_000_000_00, bis: m(jetzt - 1) },
      { id: 'Z4', art: 'STRESSTEST', wert: 0 },
      { id: 'Z5', art: 'DAVON_LEBEN', wert: 0, bis: m(jetzt + 12) },
      { id: 'Z6', art: 'PRUEFUNGEN', wert: 50 },
      { id: 'Z7', art: 'NETTOVERMOEGEN', wert: 1, bis: m(jetzt + 1), beendet: jetzt },
    ]);
    const z = zielZeilen(s, welt, null);
    expect(z.map((x) => x.id)).toEqual(['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6']);
    const [nv, pr, cf, st, dl, pr50] = z;
    expect(nv).toMatchObject({ zustand: 'offen', mitPrognose: true });
    expect(nv?.satz).toMatch(/^Es fehlen .*Spanne/);
    expect(pr).toMatchObject({ zustand: 'erreicht', mitPrognose: false, bisText: null });
    expect(pr?.satz).toMatch(/^Erreicht\./);
    expect(cf).toMatchObject({ zustand: 'verfehlt', mitPrognose: false });
    expect(cf?.satz).toMatch(/^Das Datum ist vorbei/);
    expect(st).toMatchObject({ istText: 'noch nicht gerechnet', anteilBp: 0, mitPrognose: false });
    expect(st?.satz).toMatch(/^Rechne den Stresstest/);
    expect(dl?.zielText).toMatch(/\(deine Lebenshaltung\)$/);
    expect(dl?.satz).toMatch(/im Monat/);
    expect(pr50?.satz).toMatch(/^Noch \d+ Angebote/);
    expect(zielZeilen(s, welt, true).find((x) => x.id === 'Z4')).toMatchObject({ istText: 'bestanden' });
    expect(zielZeilen(s, welt, false).find((x) => x.id === 'Z4')?.istText).toBe('nicht bestanden');
  });

  it('vergebene Zielarten fallen aus den Vorlagen', () => {
    const alle = freieVorlagen(start);
    expect(alle).toHaveLength(ZIEL_VORLAGEN.length);
    const s = mitZielen(start, [{ id: 'Z1', art: 'PRUEFUNGEN', wert: 1 }]);
    expect(freieVorlagen(s).some((v) => v.art === 'PRUEFUNGEN')).toBe(false);
  });

  it('Vorlage ohne Dauer und Prüfungen ohne Anzahl', () => {
    expect(zielAusVorlage({ art: 'PRUEFUNGEN' } as never, m(10))).toEqual({
      typ: 'zielSetzen',
      art: 'PRUEFUNGEN',
      wert: 1,
    });
    expect(zielAusVorlage({ art: 'NETTOVERMOEGEN' } as never, m(10))).toEqual({
      typ: 'zielSetzen',
      art: 'NETTOVERMOEGEN',
      wert: 0,
    });
  });
});

describe('Prognose', () => {
  const p = (erreichtAb?: number): ZielPrognose =>
    ({
      monat: m(30),
      band: { p10: 50_00, p50: 100_00, p90: 300_00 },
      pfade: 12,
      monate: 24,
      ...(erreichtAb === undefined ? {} : { erreichtAb: m(erreichtAb) }),
    }) as never;

  it('Anteile am Ziel begrenzt auf 0 bis 100 %, Satz mit und ohne Erreichen', () => {
    const t = prognoseText('NETTOVERMOEGEN', p(20), 200_00);
    expect(t).toMatchObject({ vonBp: 2_500, mitteBp: 5_000, bisBp: 10_000 });
    expect(t.satz).toMatch(/12 Marktpfaden bei .* bis .*Im mittleren Pfad erreichst du das Ziel im /);
    expect(prognoseText('NETTOVERMOEGEN', p(), 200_00).satz).toMatch(/bis dahin nicht\.$/);
    expect(prognoseText('NETTOVERMOEGEN', p(), 0)).toMatchObject({ vonBp: 0, mitteBp: 0, bisBp: 0 });
  });
});

describe('Statistiken und Auszeichnungen ohne Objekt', () => {
  it('Leersätze ohne Objekt und ohne Prüfung', () => {
    const leer = { ...start, objekte: {}, darlehen: {} } as Spielstand;
    const [, cf, bel, pr] = statistiken(leer, welt);
    expect(cf?.satz).toMatch(/^Ohne Objekt/);
    expect(bel).toMatchObject({ wert: 'noch kein Objekt' });
    expect(pr?.wert).toMatch(/Angebot/);
  });

  it('Auszeichnungen mit Fortschritt „x von y“', () => {
    for (const a of auszeichnungZeilen(gekauft)) expect(a.fortschritt).toMatch(/^\d+ von \d+$/);
  });
});
