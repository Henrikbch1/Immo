import { MARKTREIHEN } from '@immo/data';
import { pw } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';

describe('Geerbte Wohnung (S5)', () => {
  it('der Preis des Erblassers folgt dem Preisindex im Datenpaket: Ende 2011 zu jüngstem Wert', () => {
    const punkte = MARKTREIHEN.preis.punkte;
    const damals = punkte.find((p) => p[0] === '2011-Q4')?.[1] as number;
    const heute = punkte.at(-1)?.[1] as number;
    expect(pw('spieler.S5.erbe.preisfaktor')).toBe(Math.round((damals * 10_000) / heute));
  });
});
