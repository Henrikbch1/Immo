import { bp, eur, vergleicheRechtsformen } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { aussage, beste } from './ansicht.ts';

const basis = {
  jahr: 2026,
  ueberschussCent: eur(30_000),
  zveUebrigCent: eur(80_000),
  splitting: false,
  hebesatzBp: bp(40_000),
  kuerzung: true,
  ausschuettungBp: bp(0),
};

describe('Aussage des Rechners Privat oder GmbH', () => {
  it('hohes Einkommen, Thesaurierung: in der GmbH bleibt mehr, bei dir kommt privat mehr an', () => {
    const r = vergleicheRechtsformen(basis);
    expect(beste(r, (x) => x.nachSteuerCent)).toBe('GMBH');
    expect(aussage(r)).toContain('„GmbH“ am meisten');
    expect(aussage(r)).toContain('Bei dir privat kommt aber mit der Form „Privat“');
  });

  it('kleiner Überschuss: privat bleibt am meisten', () => {
    const r = vergleicheRechtsformen({ ...basis, ueberschussCent: eur(3_000), zveUebrigCent: eur(20_000) });
    expect(aussage(r)).toBe('Bei diesen Annahmen bleibt privat am meisten nach Steuern und Kosten.');
  });

  it('ohne Ergebnisse leer', () => {
    expect(aussage([])).toBe('');
  });
});
