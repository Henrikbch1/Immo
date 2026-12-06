import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { spielstandHash } from '../speichern/spielstand.ts';
import { weiter } from '../zeit/monat.ts';
import { K2_SEED, szenarioK2 } from './k2.ts';

describe('Szenario K2', () => {
  it('Profil S1, fester Seed, Hilfestufe 1', () => {
    const s = neuesSpiel(szenarioK2());
    expect(s.meta.seed).toBe(K2_SEED);
    expect(s.meta.profilId).toBe('S1');
    expect(s.einstellungen.hilfestufe).toBe(1);
  });

  it('gleicher Seed, gleiche ersten Angebote und gleicher Hash nach drei Monaten', () => {
    const lauf = () => {
      let s = neuesSpiel(szenarioK2());
      for (let i = 0; i < 3; i++) s = weiter(s, { typ: 'MONAT' }).stand;
      const region = Object.keys(s.regionen)[0] as string;
      return { ids: aktiveAngebotIds(s, region).slice(0, 3), hash: spielstandHash(s) };
    };
    const a = lauf();
    const b = lauf();
    expect(a).toEqual(b);
  });
});
