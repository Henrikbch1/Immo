import { monatsbericht, plusMonate, weiter } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { mitAntworten, WELT } from '../finanzierung/testHilfe.ts';
import {
  diagrammBeschreibung,
  kopfsatz,
  MAX_ROUTINE_ZEILEN,
  routineZeilen,
  tabellenZeilen,
  wasserfallZeilen,
} from './ansicht.ts';

const stand = weiter(mitAntworten(), { typ: 'MONAT' }, WELT).stand;
const bericht = monatsbericht(stand, plusMonate(stand.uhr.monat, -1));

describe('Monatsbericht-Ansicht', () => {
  it('Kopfsatz nennt Monat, Richtung und Endstand, ohne Gedankenstrich', () => {
    const satz = kopfsatz(bericht);
    expect(satz).toMatch(/^[A-ZÄÖÜ][a-zäöü]+ \d{4}: Deine Liquidität ist /);
    expect(satz).not.toMatch(/[–—]/);
  });

  it('Wasserfall: Anfang, Posten mit Bewegung, Ende; Summe der Posten ist die Veränderung', () => {
    const z = wasserfallZeilen(bericht);
    expect(z[0]?.schluessel).toBe('anfang');
    expect(z.at(-1)?.schluessel).toBe('ende');
    const deltas = z.filter((x) => x.art === 'delta').reduce((a, x) => a + x.wertCent, 0);
    expect((z[0]?.wertCent ?? 0) + deltas).toBe(z.at(-1)?.wertCent);
  });

  it('Tabelle enthält alle sechs Posten und beide Summen', () => {
    const t = tabellenZeilen(bericht);
    expect(t).toHaveLength(8);
    expect(t.map((x) => x.posten)).toEqual([
      'ANFANG',
      'MIETEN',
      'HAUSGELD',
      'ZINSEN',
      'TILGUNG',
      'SPARRATE',
      'EINMALIG',
      'ENDE',
    ]);
  });

  it('Beschreibung nennt Anfangs- und Endstand', () => {
    expect(diagrammBeschreibung(bericht)).toMatch(/Das Konto ging von .* auf /);
  });

  it('Routine: höchstens sieben Zeilen, überzählige gebündelt', () => {
    const viel = {
      ...bericht,
      routineBuchungen: [],
      routine: [
        'WILLKOMMEN',
        'NEUES_JAHR',
        'MONATSABSCHLUSS',
        'BEWERBER_EINGANG',
        'BEWERBER_PRUEFUNG_ERGEBNIS',
        'MIETVERTRAG_BEGINNT',
        'BANK_ANTWORT',
        'UEBERGABE',
        'DEAL_VERLOREN',
      ].map((code) => ({ code: code as never, anzahl: 1 })),
    };
    const z = routineZeilen(viel);
    expect(z).toHaveLength(MAX_ROUTINE_ZEILEN);
    expect(z.at(-1)).toMatch(/^3 weitere/);
  });
});
