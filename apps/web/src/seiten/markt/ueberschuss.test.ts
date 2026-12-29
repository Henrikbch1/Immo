import { aktiveAngebotIds, neuesSpiel, spielerSicht } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { WELT } from '../finanzierung/testHilfe.ts';
import { kalkulatorAnsicht } from '../kalkulator/ansicht.ts';
import { vorbelegungAusSicht } from '../kalkulator/vorbelegung.ts';
import { annahmenZahlen, standardAnnahmen } from '../vergleich/annahmen.ts';
import { filtere, marktListe } from './ansicht.ts';
import { marktSucheAus } from './suche.ts';
import { ueberschussRechner, ueberschussText } from './ueberschuss.ts';
import { alleZeilen } from './zeilen.ts';

const S = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const AN = standardAnnahmen(S, WELT);
const RECHNER = ueberschussRechner(S, WELT, annahmenZahlen(AN));
const ZEILEN = alleZeilen(S, WELT);

describe('Überschuss je Angebot', () => {
  it('rechnet für jedes Angebot dasselbe wie der Kalkulator', () => {
    const ids = WELT.regionen.flatMap((r) => aktiveAngebotIds(S, r.id));
    expect(ids.length).toBeGreaterThan(30);
    for (const id of ids) {
      const sicht = spielerSicht(S, id);
      const region = WELT.regionen.find((r) => r.id === sicht.regionId);
      const e = vorbelegungAusSicht(sicht, region).eingabe;
      const r = kalkulatorAnsicht({ ...e, ...AN }, S.uhr.monat).ergebnis?.r;
      const soll = r ? Math.round(r.kaskade.liquiditaetNachRuecklagen.wert / 12) : null;
      expect(RECHNER(id), id).toBe(soll);
    }
  });

  it('mehr Eigenkapital verbessert ihn, ohne gültige Annahmen gibt es keinen', () => {
    const id = ZEILEN.find((z) => z.istMieteCent > 0)?.id as string;
    const mehr = ueberschussRechner(S, WELT, annahmenZahlen({ ...AN, eigenkapital: '80.000' }));
    expect(mehr(id) as number).toBeGreaterThan(RECHNER(id) as number);
    expect(annahmenZahlen({ ...AN, zins: '' })).toBeNull();
    expect(ueberschussRechner(S, WELT, null)(id)).toBeNull();
  });

  it('sortiert absteigend und lässt mit „Trägt sich selbst“ nur Angebote ohne Zuschuss übrig', () => {
    const viel = ueberschussRechner(S, WELT, annahmenZahlen({ ...AN, eigenkapital: '100.000' }));
    const werte = marktListe(ZEILEN, { sort: 'ueberschuss' }, viel).map((z) => viel(z.id) ?? -1e12);
    expect(werte).toEqual([...werte].sort((a, b) => b - a));
    const traegt = filtere(ZEILEN, { traegt: true }, viel);
    expect(traegt.length).toBe(werte.filter((w) => w >= 0).length);
    expect(traegt.length).toBeGreaterThan(0);
    // Ohne Rechner bleibt keins übrig, statt alle ungeprüft zu zeigen.
    expect(filtere(ZEILEN, { traegt: true })).toEqual([]);
  });

  it('nennt die Richtung als Wort und kennt die Suche aus dem Link', () => {
    expect(ueberschussText(-31_240)).toBe('Zuschuss 312\u00a0€ im Monat, geschätzt');
    expect(ueberschussText(4_510)).toBe('Überschuss 45\u00a0€ im Monat, geschätzt');
    expect(ueberschussText(-20)).toBe('Überschuss 0\u00a0€ im Monat, geschätzt');
    expect(marktSucheAus({ sort: 'ueberschuss', traegt: 'true' })).toEqual({
      sort: 'ueberschuss',
      traegt: true,
    });
  });
});
