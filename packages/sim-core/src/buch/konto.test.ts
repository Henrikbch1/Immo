import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { BUCHUNGS_ARTEN } from './arten.ts';
import { bucheSofort, kontoErklaerung } from './konto.ts';

describe('kontoErklaerung (03 §3.1 O-01)', () => {
  it('der Rechenweg enthält jede Buchungsart und ergibt den Kontostand', () => {
    const start = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });
    for (const art of BUCHUNGS_ARTEN) {
      for (const betragCent of [12_345, -12_345]) {
        const s = bucheSofort(start, { art, betragCent });
        expect(kontoErklaerung(s).wert, art).toBe(s.konten.giroCent);
      }
    }
  });
});
