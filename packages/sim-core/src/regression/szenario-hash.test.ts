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
    // ZG: neuer Hash. Im Vergleich beider Stände ändern sich nur Angebote der Art MFH: Wohnungen übereinander sind gleich groß
    // (`hausAufteilung`), dazu die daraus folgenden Mieten, Hauskosten, Mängelkosten und Preise. Eigentumswohnungen bleiben gleich.
    // ZR T2: neuer Hash. Im Vergleich beider Stände ändert sich nur `angebote.*.wahr.maengel[].bauteil`: Das Gewerk trifft nicht mehr
    // immer die Heizung. Preise, Kosten und Zufallsströme sind gleich.
    // ZR T5: neuer Hash. Ursache ist allein `meta.schemaVersion` 11: Mit 10 eingesetzt ergibt derselbe Stand den alten Hash.
    // Z25 T4: neuer Hash. Ursache ist allein `meta.schemaVersion` 12: Mit 11 eingesetzt ergibt derselbe Stand den alten Hash.
    // ZP T1: neuer Hash. Ursache sind glatte Angebotspreise (`offers.preis.rundung.*`) und das neue Feld `angebote.*.preise`: Mit
    // Rundung auf 1 Cent und ohne das Feld ergibt derselbe Stand den alten Hash.
    // Der Preisverlauf der Regionen kam danach dazu und ändert sonst nichts: Ohne das Feld gilt der Hash von ZP weiter.
    const { marktverlauf, ...ohneVerlauf } = s;
    expect(marktverlauf?.R01?.preis).toHaveLength(7);
    expect(spielstandHash(ohneVerlauf)).toBe(
      '6f017f6da2970ac8285afff7efec9cc60822df0fd04d8d6fd48d9ffac534a6c4',
    );
  });
});
