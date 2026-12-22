/**
 * Hash je Szenario (02 §6 P6, Z19 T2): ein historisches Testszenario mit den Testreihen läuft 18 Monate; der Hash ist
 * Golden. Ändert er sich, muss die Ursache im Commit stehen (CLAUDE.md „Tests“). Echte Reihen: `apps/web` (H2, H4).
 */
import { describe, expect, it } from 'vitest';
import { spielstandHash } from '../speichern/spielstand.ts';
import { spielAusSzenario } from '../szenario/start.ts';
import type { SzenarioDaten } from '../szenario/typen.ts';
import { weltMit } from '../testhelfer/bestand.ts';
import { testReihen } from '../testhelfer/reihen.ts';
import { monatsSchritt } from '../zeit/monat.ts';

const SZ: SzenarioDaten = {
  id: 'hash-test',
  schema: 1,
  titel: 'Hash-Test',
  lernziele: ['ZIEL_EINS'],
  start: '2021-02',
  ende: '2022-12',
  modus: 'GEMISCHT',
  makro: { replayBis: '2022-03', overrides: [], schocks: [] },
  regeln: {
    jahrgangStart: 'DE-2021',
    politik: [],
    ersatz: [
      { bereich: 'EST_TARIF', durch: 'DE-2026', luecke: 'LR-22', text: 'Tarif 2026 statt des damaligen' },
      { bereich: 'MIETRECHT', durch: 'DE-2026', luecke: 'LR-40', text: 'aktuelle Verordnungen ab Beginn' },
    ],
  },
  startprofil: 'S2',
  bank: 'AUTO',
  ereignisse: { filter: [], dichte: 'NORMAL' },
  sichtbarkeit: { blindmodus: false },
};

describe('Hash je Szenario (Golden)', () => {
  it('GEMISCHT mit Testreihen, 18 Monate', () => {
    const welt = { ...weltMit(), marktreihen: testReihen() };
    let s = spielAusSzenario(SZ, welt, '0123456789abcdef0123456789abcdef');
    for (let i = 0; i < 18; i++) s = monatsSchritt(s, welt);
    // ZF: neuer Hash. Im Vergleich beider Stände ändern sich nur `angebote.*.preisCent` (Preis nach sichtbarem Zustand statt nach
    // verdeckten Mängeln) und das neue Feld `wahr.maengel[].bauteil`.
    expect(spielstandHash(s)).toBe('a35b291ae72d77576014284566692cec3fc3364fc5c343cf7ed3ed31b0c7fe69');
  });
});
