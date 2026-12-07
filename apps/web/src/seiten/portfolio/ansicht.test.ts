import { portfolio } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { portfolioFixture } from '../../../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { auswahlText, eintraege, gruppenSchluessel, SPALTEN, sortiere } from './ansicht.ts';
import { portfolioSucheAus } from './suche.ts';

const name = (id: string) => `Region ${id}`;

describe('Portfolio-Ansicht', () => {
  it('Suchparameter: Standard fehlt in der URL, Unsinn fällt auf den Standard zurück', () => {
    expect(portfolioSucheAus({})).toEqual({});
    expect(portfolioSucheAus({ linse: 'WERT', gruppe: 'BANK' })).toEqual({ linse: 'WERT', gruppe: 'BANK' });
    expect(portfolioSucheAus({ linse: 'x', sort: 42, ansicht: 'karten' })).toEqual({ ansicht: 'karten' });
  });

  it('ein Objekt: eine Zeile mit allen Spalten aller Linsen', () => {
    const { s, welt } = portfolioFixture(1);
    const p = portfolio(s, welt);
    const liste = eintraege(p, 'FINANZIERUNG', 'objekt', 'KEINE', name);
    expect(liste).toHaveLength(1);
    const z = p.zeilen[0];
    for (const l of Object.keys(SPALTEN) as (keyof typeof SPALTEN)[])
      for (const sp of SPALTEN[l]) expect(sp.text(z as never).length).toBeGreaterThan(0);
  });

  it('viele Objekte: natürliche Reihenfolge, Bewertung sortiert die schwächsten zuerst', () => {
    const { s, welt } = portfolioFixture(12);
    const p = portfolio(s, welt);
    expect(
      sortiere(p.zeilen, 'objekt', 'CASHFLOW')
        .map((z) => z.objekt)
        .slice(0, 3),
    ).toEqual(['O1', 'O2', 'O3']);
    const rang = { KRITISCH: 0, ACHTUNG: 1, GUT: 2 };
    const stufen = sortiere(p.zeilen, 'bewertung', 'FINANZIERUNG').map(
      (z) => rang[z.bewertung.FINANZIERUNG.stufe],
    );
    expect(stufen).toEqual([...stufen].sort((a, b) => a - b));
  });

  it('Gruppierung: Kopfzeile je Gruppe, Summen aus den Zeilen, keine Zeile geht verloren', () => {
    const { s, welt } = portfolioFixture(9);
    const p = portfolio(s, welt);
    const liste = eintraege(p, 'CASHFLOW', 'objekt', 'BANK', name);
    expect(liste.filter((e) => e.art === 'zeile')).toHaveLength(9);
    const gruppen = liste.flatMap((e) => (e.art === 'gruppe' ? [e] : []));
    expect(gruppen.map((g) => g.schluessel)).toEqual(['B1', 'B2', 'ohne']);
    expect(gruppen.reduce((a, g) => a + g.objekte, 0)).toBe(9);
    expect(gruppenSchluessel(p.zeilen[2] as never, 'BANK')).toBe('ohne');
  });

  it('Auswahltext mit Zahl', () => {
    expect(auswahlText(1)).toBe('1 Objekt ausgewählt');
    expect(auswahlText(3)).toBe('3 Objekte ausgewählt');
  });
});
