// @vitest-environment jsdom
import { neuesSpiel } from '@immo/sim-core';
import { afterEach, describe, expect, it } from 'vitest';
import { liesMerkzettel, merkzettelAus, schreibeMerkzettel } from './merkzettel.ts';

const stand = neuesSpiel({ profilId: 'S2', seed: '00112233445566778899aabbccddeeff' });
afterEach(() => localStorage.clear());

describe('Merkzettel zum gespeicherten Spiel (P-03)', () => {
  it('schreibt Profil, Monat und Kontostand und verschwindet ohne Spiel', () => {
    expect(liesMerkzettel()).toBeNull();
    schreibeMerkzettel(stand);
    expect(liesMerkzettel()).toEqual(merkzettelAus(stand));
    expect(liesMerkzettel()).toMatchObject({ profilId: 'S2', giroCent: stand.konten.giroCent });
    schreibeMerkzettel(null);
    expect(liesMerkzettel()).toBeNull();
  });

  it('beschädigte oder fremde Einträge gelten als kein Zettel', () => {
    for (const roh of ['{', '[]', '{"profilId":"S9","monat":322,"giroCent":1}', '{"profilId":"S1"}', '"x"']) {
      localStorage.setItem('immo.merkzettel', roh);
      expect(liesMerkzettel()).toBeNull();
    }
  });
});
