import { type AngebotSicht, cents, monthIndex, pw } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { describe, expect, it } from 'vitest';
import {
  ALLE_REGIONEN,
  alterText,
  anbieterText,
  anzahlKlasse,
  bierdeckelHinweis,
  filtere,
  klassenSpanne,
  leerZustand,
  type MarktZeile,
  marktListe,
  marktSucheAus,
  mitRegion,
  sortiere,
  zeileAus,
} from './ansicht.ts';

function sicht(teil: Partial<AngebotSicht> & { id: string }): AngebotSicht {
  return {
    regionId: 'R03',
    objektart: 'ETW',
    kanal: 'PORTAL',
    eingestellt: monthIndex(2026, 11),
    preisCent: cents(20_000_000),
    preisschritt: 0,
    preisverlauf: { staende: [], vollstaendig: true },
    strasse: 'Lindenstraße',
    inserate: [],
    expose: { flaecheM2x100: 6_500, istMieteCent: cents(75_000), baujahr: 1974, textBausteine: [] },
    wissen: {} as AngebotSicht['wissen'],
    alterMonate: 0,
    status: 'AKTIV',
    laufend: [],
    erledigt: [],
    befunde: {},
    befundBauteile: {},
    rundgang: null,
    einbauJahre: {},
    ...teil,
  };
}

const Z = (teil: Partial<AngebotSicht> & { id: string }, region = 'Hannover') =>
  zeileAus(sicht(teil), { name: region, land: region === 'Bremen' ? 'HB' : 'NDS' });

describe('zeileAus (Bierdeckel auf Exposé-Basis)', () => {
  it('rechnet Preis je m², Bruttorendite und Faktor aus den Exposé-Angaben', () => {
    const z = Z({ id: 'A-R03-1-1' });
    expect(z.preisJeM2Cent).toBe(307_692); // 200.000 € / 65 m²
    expect(z.bruttorenditeBp).toBe(450); // 9.000 € Jahresmiete / 200.000 €
    expect(z.faktorX100).toBe(2_222);
    expect(z.titel).toBe('Wohnung Lindenstraße, 65 m²');
  });
  it('markiert Preissenkungen und zeigt halbe Quadratmeter mit Komma', () => {
    const z = Z({
      id: 'x',
      preisschritt: 2,
      expose: { flaecheM2x100: 5_450, istMieteCent: cents(0), baujahr: 1990, textBausteine: [] },
    });
    expect(z.preisgesenkt).toBe(true);
    expect(z.titel).toContain('54,5');
    expect(z.faktorX100).toBe(0);
    expect(z.bruttorenditeBp).toBe(0);
  });
});

describe('marktSucheAus (Deep-Link)', () => {
  const faelle: [string, Record<string, unknown>, unknown][] = [
    ['leer', {}, {}],
    [
      'gültig',
      { region: 'R01', sort: 'preis', preisMax: 250000, nurNeu: true },
      { region: 'R01', sort: 'preis', preisMax: 250000, nurNeu: true },
    ],
    ['Zahl als Text', { preisMax: '180000' }, { preisMax: 180000 }],
    ['Vorgabesortierung entfällt', { sort: 'neu' }, {}],
    ['ganzes Land', { region: 'land-NRW' }, { region: 'land-NRW' }],
    ['Land falsch geschrieben', { region: 'land-bayern' }, {}],
    ['Unsinn fällt weg', { region: 'Hamburg', sort: 'x', preisMax: -5, nurNeu: 'nein' }, {}],
    ['Nachkomma', { preisMax: 1.5 }, {}],
  ];
  it.each(faelle)('%s', (_n, roh, soll) => {
    expect(marktSucheAus(roh)).toEqual(soll);
  });
});

describe('Filter und Sortierung', () => {
  const zeilen: MarktZeile[] = [
    Z({ id: 'b', regionId: 'R03', preisCent: cents(30_000_000), alterMonate: 2 }),
    Z({ id: 'a', regionId: 'R01', preisCent: cents(15_000_000), alterMonate: 0 }, 'Bremen'),
    Z({
      id: 'c',
      regionId: 'R03',
      preisCent: cents(15_000_000),
      alterMonate: 0,
      expose: { flaecheM2x100: 3_000, istMieteCent: cents(90_000), baujahr: 2001, textBausteine: [] },
    }),
  ];
  const ids = (l: readonly MarktZeile[]) => l.map((z) => z.id);

  it.each([
    ['ohne Filter', {}, ['b', 'a', 'c']],
    ['Region', { region: 'R03' }, ['b', 'c']],
    ['ganzes Land (ZL)', { region: 'land-HB' }, ['a']],
    ['Land ohne Angebot', { region: 'land-BY' }, []],
    ['Höchstpreis in Euro', { preisMax: 150000 }, ['a', 'c']],
    ['nur neue', { nurNeu: true }, ['a', 'c']],
    ['kombiniert', { region: 'R03', preisMax: 150000, nurNeu: true }, ['c']],
  ] as const)('filtere: %s', (_n, suche, soll) => {
    expect(ids(filtere(zeilen, suche))).toEqual(soll);
  });

  it.each([
    ['neu', ['a', 'c', 'b']],
    ['preis', ['a', 'c', 'b']],
    ['preisM2', ['a', 'b', 'c']],
    ['rendite', ['c', 'a', 'b']],
  ] as const)('sortiere: %s, bei Gleichstand nach Id', (sort, soll) => {
    expect(ids(sortiere(zeilen, sort))).toEqual(soll);
  });

  it('Bestätigung: nur Angebote, die sicher passen', () => {
    const mit = [
      zeileAus(sicht({ id: 'a' }), { name: 'Hannover', land: 'NDS' }, true),
      zeileAus(sicht({ id: 'b' }), { name: 'Hannover', land: 'NDS' }, false),
      zeileAus(sicht({ id: 'c' }), { name: 'Hannover', land: 'NDS' }),
    ];
    expect(ids(filtere(mit, { bestaetigt: true }))).toEqual(['a']);
    expect(leerZustand(mit.slice(1), { bestaetigt: true })).toEqual({
      art: 'gefiltert',
      hinweis: 'Am meisten schließt deine Bestätigung aus. Ohne diesen Filter wären es 2 Angebote.',
    });
  });

  it('marktListe filtert vor dem Sortieren', () => {
    expect(ids(marktListe(zeilen, { region: 'R03', sort: 'preis' }))).toEqual(['c', 'b']);
  });
});

describe('leerZustand', () => {
  const zeilen = [Z({ id: 'a', preisCent: cents(15_000_000) }), Z({ id: 'b', preisCent: cents(16_000_000) })];
  it('ohne Angebote im Spiel', () => {
    expect(leerZustand([], {})).toEqual({ art: 'keinMarkt' });
  });
  it('zeigt die Liste, solange etwas übrig bleibt', () => {
    expect(leerZustand(zeilen, { preisMax: 160000 })).toEqual({ art: 'liste' });
  });
  it('nennt den Filter, der am meisten ausschließt', () => {
    const r = leerZustand(zeilen, { preisMax: 100000, nurNeu: true });
    expect(r).toEqual({
      art: 'gefiltert',
      hinweis: 'Am meisten schließt der Höchstpreis aus. Ohne diesen Filter wären es 2 Angebote.',
    });
  });
});

describe('Kartenklassen und Texte', () => {
  it.each([
    [0, 10, 0],
    [1, 10, 1],
    [2, 10, 1],
    [3, 10, 2],
    [10, 10, 5],
    [1, 1, 1],
  ] as const)('anzahlKlasse(%i von %i) = %i', (n, max, k) => {
    expect(anzahlKlasse(n, max)).toBe(k);
  });
  it('Klassenspannen decken 1 bis Maximum lückenlos ab', () => {
    const spannen = ([1, 2, 3, 4, 5] as const).map((k) => klassenSpanne(k, 10));
    expect(spannen).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
      [9, 10],
    ]);
  });
  it('Alterstext ohne Countdown', () => {
    expect(alterText(0)).toBe('Neu in diesem Monat');
    expect(alterText(1)).toBe('Seit einem Monat');
    expect(alterText(3)).toBe('Seit 3 Monaten');
  });
  it('Hilfestufe: Stufe 3 knapper', () => {
    expect(bierdeckelHinweis(1)).toBe('nach Angaben im Exposé');
    expect(bierdeckelHinweis(2)).toBe('nach Angaben im Exposé');
    expect(bierdeckelHinweis(3)).toBe('laut Exposé');
  });
});

describe('anbieterText', () => {
  it('Makler nennt Satz und Betrag der Käuferprovision, privat und ohne Inserat keine Provision', () => {
    const satz = pw('knk.makler.kaeuferSatz');
    const makler = anbieterText('MAKLER', 20_000_000);
    expect(makler).toContain(formatProzentAusBp(satz));
    expect(makler).toContain(formatEuro(Math.round((20_000_000 * satz) / 10_000), { ganz: true }));
    expect(anbieterText('PORTAL', 20_000_000)).toContain('keine Maklerprovision');
    expect(anbieterText('OFFMARKET', 20_000_000)).toContain('keine Maklerprovision');
  });
});

describe('Region zum Einstieg (U-04)', () => {
  it('ohne Angabe die eigene Region, mit „alle“ keine Einschränkung, eine Wahl bleibt', () => {
    expect(mitRegion({ sort: 'preis' }, 'R01', 28)).toEqual({ sort: 'preis', region: 'R01' });
    expect(mitRegion(marktSucheAus({ region: 'alle' }), 'R01', 28).region).toBeUndefined();
    expect(mitRegion({ region: 'R03' }, 'R01', 28).region).toBe('R03');
  });

  it('ohne Angebote in der eigenen Region gleich alle', () => {
    expect(mitRegion({}, 'R01', 0).region).toBeUndefined();
    expect(marktSucheAus({ region: ALLE_REGIONEN }).region).toBe('alle');
  });
});
