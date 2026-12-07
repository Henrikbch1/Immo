import {
  anwenden,
  befehl,
  bewirtschaftungsCashflow,
  eur,
  jahrVon,
  monthIndex,
  type Spielstand,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { buchung as b, quelle } from '../../../../../packages/sim-core/src/steuer/testhelfer.ts';
import { imJanuar } from '../abrechnung/testHilfe.ts';
import { bruecke, steuernAnsicht, steuernErklaerung, steuernSucheAus, tabellenZeilen } from './ansicht.ts';

/** Golden T11 (Recherche 10 §1.9): Miete 6.000, Kosten 1.500, Zins 2.000, Tilgung 2.000, Rücklage 500, AfA 2.000. */
function goldenStand(): Spielstand {
  const q = quelle(
    [
      b('MIETE_KALT', 6_000, monthIndex(2027, 6)),
      b('HAUSGELD_NICHT_UMLAGEF', -1_500, monthIndex(2027, 7)),
      b('ZINS_DARLEHEN', -2_000, monthIndex(2027, 8)),
      b('TILGUNG', -2_000, monthIndex(2027, 9)),
      b('HAUSGELD_RUECKLAGE_ZUFUEHRUNG', -500, monthIndex(2027, 10)),
    ],
    [{ kaufpreisEuro: 125_000, nlw: monthIndex(2027, 1), baujahr: 1_990 }],
  );
  const basis = imJanuar();
  return {
    ...basis,
    ...q,
    uhr: { ...basis.uhr, monat: monthIndex(2027, 12) },
    spieler: {
      ...basis.spieler,
      steuer: { variante: 'A_GRENZSTEUERSATZ', grenzsteuersatzBp: 4_200, zveUebrigJahrCent: 0 },
    },
  } as Spielstand;
}

describe('Steuern: Ansicht (AK-S30-1)', () => {
  const a = steuernAnsicht(goldenStand(), {});

  it('der Cashflow der Brücke ist derselbe wie im Jahresbericht (eine Zahl, zwei Seiten)', () => {
    const s = goldenStand();
    expect(a?.cashflowCent).toBe(bewirtschaftungsCashflow(s, 2027));
  });

  it('stimmt mit dem Golden-Fall T11 überein: Ergebnis 500, Steuer 210, Cashflow 0 vor Steuern', () => {
    expect(a?.jahr).toBe(2027);
    expect(a?.stand).toBe('VORSCHAU');
    expect(a?.ergebnisCent).toBe(eur(500));
    expect(a?.wirkungCent).toBe(eur(210));
    expect(a?.wirkungText).toBe('Voraussichtliche Nachzahlung von 210 €');
    const z = (id: string) => a?.zeilen.find((x) => x.id === id)?.summe;
    expect(z('einnahmen')).toBe(eur(6_000));
    expect(z('wk')).toBe(-eur(3_500));
    expect(z('afa')).toBe(-eur(2_000));
    expect(z('ergebnis')).toBe(eur(500));
  });

  it('die Brücke geht vom Ergebnis über AfA, Tilgung und Rücklage zum Cashflow', () => {
    const ids = a?.bruecke.map((x) => x.id);
    expect(ids).toEqual(['ergebnis', 'afa', 'tilgung', 'ruecklage', 'cashflow']);
    expect(a?.cashflowCent).toBe(eur(500 + 2_000 - 2_000 - 500));
    const summe = a?.bruecke.slice(0, -1).reduce((x, z) => x + z.cent, 0);
    expect(summe).toBe(a?.cashflowCent);
  });

  it('Gebäudeanteil ist geschätzt, solange du keine Aufteilung gesetzt hast', () => {
    expect(a?.geschaetzt).toEqual(['O1']);
    expect(a?.aufteilung[0]?.gesperrt).toBe(false);
  });

  it('der Satz über der Tabelle nennt den Unterschied von Ergebnis und Konto', () => {
    expect(a?.satz).toMatch(/Steuerlich bleibt ein Gewinn von 500/);
  });

  it('die Tabelle zeigt Kosten negativ und lässt Posten ohne Wert weg', () => {
    const ids = a?.zeilen.map((x) => x.id);
    expect(ids).toContain('MIETE_KALT');
    expect(ids).toContain('ZINS_DARLEHEN');
    expect(ids).not.toContain('GRUNDSTEUER');
    expect(a?.zeilen.find((x) => x.id === 'ZINS_DARLEHEN')?.summe).toBe(-eur(2_000));
  });

  it('AK-S30-2: die Erklär-Karte der AfA nennt Basis, Satz und Monate', () => {
    const e = steuernErklaerung(goldenStand(), 2027, 'afa', 'O1');
    expect(e?.start).toBe('steuer.afa');
    expect(Object.keys(e?.kennzahlen ?? {})).toEqual(
      expect.arrayContaining([
        'steuer.afa',
        'steuer.afa.basisAnteilig',
        'steuer.afa.monate',
        'steuer.afa.jahresbetrag',
      ]),
    );
    const ergebnis = steuernErklaerung(goldenStand(), 2027, 'ergebnis', 'O1');
    expect(ergebnis?.kennzahlen['steuer.afa']).toBeDefined();
    expect(steuernErklaerung(goldenStand(), 2027, 'wirkung', null)?.start).toBe('steuer.wirkung');
  });

  it('nach der Abgabe zeigt das Formular deine aktuelle Einstellung, die Rechnung bleibt die abgegebene', () => {
    const januar = imJanuar();
    const jahr = jahrVon(januar.uhr.monat) - 1;
    let s = anwenden(januar, befehl(januar, { typ: 'steuererklaerungAbgeben', jahr }), null);
    s = anwenden(
      s,
      befehl(s, { typ: 'grenzsteuersatzSetzen', variante: 'TARIF', grenzsteuersatzBp: 3_000 }),
      null,
    );
    const x = steuernAnsicht(s, { jahr });
    expect(x?.variante).toBe('TARIF');
    expect(x?.grenzsteuersatzBp).toBe(3_000);
    expect(x?.varianteText).toBe(`Grenzsteuersatz ${januar.spieler.steuer.grenzsteuersatzBp / 100}\u00a0%`);
  });

  it('ohne Objekt gibt es keine Ansicht; die Suche nimmt nur gültige Werte', () => {
    expect(steuernAnsicht({ ...goldenStand(), objekte: {} }, {})).toBeNull();
    expect(steuernSucheAus({ jahr: '2027', objekt: 'O1' })).toEqual({ jahr: 2027, objekt: 'O1' });
    expect(steuernSucheAus({ jahr: 'x', objekt: '<b>' })).toEqual({});
  });

  it('keine Gedankenstriche und Mittelpunkte in den Texten', () => {
    expect(JSON.stringify(a)).not.toMatch(/[–—]| · /);
  });

  it('leere Eingaben ergeben leere Tabellen ohne Absturz', () => {
    expect(tabellenZeilen([]).map((x) => x.id)).toEqual(['einnahmen', 'wk', 'afa', 'ergebnis']);
    expect(bruecke([]).cashflowCent).toBe(0);
  });
});
