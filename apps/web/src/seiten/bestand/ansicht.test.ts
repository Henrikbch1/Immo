import { objektDetail, objektIds, portfolio } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { portfolioFixture } from '../../../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { bestandSumme, statusZeilen } from './ansicht.ts';

describe('statusZeilen (AK-S21-3)', () => {
  const leer = {
    AKTIV: 0,
    VERTRAG: 0,
    AUSWAHL: 0,
    INSERIERT: 0,
    LEER_HERRICHTUNG: 0,
    SELBST: 0,
    KUENDIGUNG: 0,
    RAEUMUNG: 0,
    AUSZUG: 0,
  };
  it('unterscheidet Herrichtung, inseriert, Bewerber ausgewählt und vermietet', () => {
    const z = statusZeilen({ status: { ...leer, LEER_HERRICHTUNG: 1, INSERIERT: 2, AUSWAHL: 1, AKTIV: 3 } });
    expect(z).toEqual([
      '3 Einheiten vermietet',
      '1 Einheit mit ausgewähltem Bewerber',
      '2 Einheiten inseriert, Bewerber kommen',
      '1 Einheit leer, wird hergerichtet',
    ]);
  });
  it('mehrere leere Einheiten: „werden hergerichtet“', () => {
    expect(statusZeilen({ status: { ...leer, LEER_HERRICHTUNG: 5 } })).toEqual([
      '5\u00a0Einheiten leer, werden hergerichtet',
    ]);
  });
  it('ohne Einheiten keine Zeile', () => {
    expect(statusZeilen({ status: leer })).toEqual([]);
  });
});

describe('bestandSumme (U-09)', () => {
  it('stimmt mit den Zeilen und mit der Summenleiste im Portfolio überein', () => {
    const { s: basis, welt } = portfolioFixture(6);
    const s = monate(basis, welt, 2);
    const summe = bestandSumme(objektIds(s).map((id) => objektDetail(s, welt, id)));
    const p = portfolio(s, welt).summe;
    expect(summe.marktwertCent).toBe(p.marktwert.wert);
    expect(summe.restschuldCent).toBe(p.restschuld.wert);
    expect(summe.cashflowCent).toBe(p.cashflowNachFinanzierung.wert);
    expect([summe.einheiten, summe.vermietet, summe.leer]).toEqual([p.einheiten, p.vermietet, p.leer]);
    expect(summe.beleihungText).toMatch(/^\d+\s% des Marktwerts$/);
  });

  it('ohne Darlehen heißt es schuldenfrei', () => {
    const { s, welt } = portfolioFixture(1);
    const ohne = { ...objektDetail(s, welt, 'O1'), restschuldCent: 0 as never };
    expect(bestandSumme([ohne]).beleihungText).toBe('schuldenfrei');
  });
});
