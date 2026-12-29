import { type Angebot, aktiveAngebotIds, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { parseDeZahl } from '@immo/ui';
import { describe, expect, it } from 'vitest';
import { WELT } from '../finanzierung/testHilfe.ts';
import { standardAnnahmen } from './annahmen.ts';
import { type Gruppe, vergleichAnsicht } from './ansicht.ts';
import { idsAus, mitIds, vergleichSucheAus } from './suche.ts';

const S = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const REGION = Object.keys(S.regionen)[0] as string;
const IDS = aktiveAngebotIds(S, REGION)
  .filter((id) => (S.angebote[id] as Angebot).expose.istMieteCent > 0)
  .slice(0, 3);
const zeile = (gruppen: Gruppe[], name: string) => {
  const z = gruppen.flatMap((g) => g.zeilen).find((x) => x.name === name);
  if (!z) throw new Error(`Zeile fehlt: ${name}`);
  return z;
};

describe('Vergleich (S-15)', () => {
  const an = standardAnnahmen(S, WELT);

  it('AK-S15-1: dieselben Annahmen für alle, mehr Eigenkapital senkt jedes Darlehen um denselben Betrag', () => {
    const mehr = { ...an, eigenkapital: String((parseDeZahl(an.eigenkapital) as number) + 10_000) };
    const werte = (x: typeof an) =>
      zeile(vergleichAnsicht(S, WELT, IDS, x).gruppen, 'Darlehen').zellen.map((z) => z.wert as number);
    const a = werte(an);
    const b = werte(mehr);
    expect(a.map((w, i) => w - (b[i] as number))).toEqual(IDS.map(() => 1_000_000));
  });

  it('je Zeile höchstens ein Wert als bester, und zwar der richtige', () => {
    const { gruppen } = vergleichAnsicht(S, WELT, IDS, an);
    const preis = zeile(gruppen, 'Angebotspreis').zellen;
    const kleinster = Math.min(...preis.map((z) => z.wert as number));
    expect(preis.filter((z) => z.best).map((z) => z.wert)).toEqual([kleinster]);
    const rendite = zeile(gruppen, 'Bruttorendite').zellen;
    expect(rendite.find((z) => z.best)?.wert).toBe(Math.max(...rendite.map((z) => z.wert as number)));
    // Zeilen ohne besser oder schlechter tragen nie eine Auszeichnung.
    expect(zeile(gruppen, 'Baujahr').zellen.some((z) => z.best)).toBe(false);
  });

  it('leere Wohnung: „keine Miete“ und „unbekannt“ statt einer erfundenen Zahl', () => {
    const id = IDS[0] as string;
    const a = S.angebote[id] as Angebot;
    const leer = {
      ...S,
      angebote: { ...S.angebote, [id]: { ...a, expose: { ...a.expose, istMieteCent: 0 } } },
    } as Spielstand;
    const { gruppen } = vergleichAnsicht(leer, WELT, IDS, an);
    expect(zeile(gruppen, 'Bruttorendite').zellen[0]?.text).toBe('keine Miete');
    expect(zeile(gruppen, 'Überschuss im Monat').zellen[0]).toMatchObject({
      text: 'unbekannt',
      wert: null,
      best: false,
    });
  });

  it('ungeprüft heißt unbekannt, nicht mängelfrei', () => {
    const { gruppen } = vergleichAnsicht(S, WELT, IDS, an);
    expect(zeile(gruppen, 'Belegte Mängel').zellen.map((z) => z.text)).toEqual(IDS.map(() => 'unbekannt'));
  });

  it('nur Unterschiede blendet gleiche Zeilen aus; unbekannte Ids fallen weg', () => {
    const nur = vergleichAnsicht(S, WELT, [...IDS, 'A-R99-1-1'], an, true);
    expect(nur.spalten).toHaveLength(IDS.length);
    expect(nur.gruppen.flatMap((g) => g.zeilen).some((z) => z.gleich)).toBe(false);
    expect(nur.gruppen.flatMap((g) => g.zeilen).map((z) => z.name)).not.toContain('Lage');
  });

  it('keine Gedankenstriche, keine Mittelpunkte', () => {
    expect(JSON.stringify(vergleichAnsicht(S, WELT, IDS, an))).not.toMatch(/[–—]| · /);
  });
});

describe('Suchparameter', () => {
  it('höchstens vier, ohne Doppelte, Unbrauchbares fällt weg', () => {
    expect(vergleichSucheAus({ ids: 'A-R01-1-1,A-R01-1-1,<x>,A-R01-1-2', nurUnterschiede: 'true' })).toEqual({
      ids: 'A-R01-1-1,A-R01-1-2',
      nurUnterschiede: true,
    });
    expect(vergleichSucheAus({ ids: 7 })).toEqual({});
    expect(idsAus({ ids: [1, 2, 3, 4, 5].map((n) => `A-R01-1-${n}`).join(',') })).toHaveLength(4);
    expect(mitIds([])).toEqual({});
  });
});
