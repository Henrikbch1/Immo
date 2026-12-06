import { describe, expect, it } from 'vitest';
import { statusZeilen } from './ansicht.ts';

describe('statusZeilen (AK-S21-3)', () => {
  const leer = {
    AKTIV: 0,
    VERTRAG: 0,
    AUSWAHL: 0,
    INSERIERT: 0,
    LEER_HERRICHTUNG: 0,
    KUENDIGUNG: 0,
    RAEUMUNG: 0,
    AUSZUG: 0,
  };
  it('unterscheidet Herrichtung, inseriert, Bewerber ausgewählt und vermietet', () => {
    const z = statusZeilen({ status: { ...leer, LEER_HERRICHTUNG: 1, INSERIERT: 2, AUSWAHL: 1, AKTIV: 3 } });
    expect(z).toEqual([
      '3 Einheiten vermietet',
      '1 Einheit Bewerber ausgewählt',
      '2 Einheiten inseriert, Bewerber kommen',
      '1 Einheit leer, wird hergerichtet',
    ]);
  });
  it('ohne Einheiten keine Zeile', () => {
    expect(statusZeilen({ status: leer })).toEqual([]);
  });
});
