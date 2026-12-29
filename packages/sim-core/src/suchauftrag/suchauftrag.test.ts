import { describe, expect, it } from 'vitest';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { weltMit } from '../testhelfer/bestand.ts';
import { weiter } from '../zeit/monat.ts';
import { landVonRegion, SUCHAUFTRAEGE_MAX, suchauftraege, trefferImMonat, trifft } from './logik.ts';
import type { Suchkriterien } from './typen.ts';

const SEED = '00112233445566778899aabbccddeeff';
const WELT = weltMit();
const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), WELT);
/** Ohne Befehlslog und Uhr: Der Zähler der Befehle zählt immer weiter. */
const inhalt = (s: Spielstand) => ({ ...s, befehlslog: [], uhr: s.uhr.monat });
const start = () => neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
const REGION = Object.keys(start().regionen)[0] as string;
const LAND = landVonRegion(WELT);
const anlegen = (s: Spielstand, kriterien: Suchkriterien) => tue(s, { typ: 'suchauftragAnlegen', kriterien });
const lauf = (s: Spielstand, n: number) =>
  weiter(s, { typ: 'BIS_DATUM', ziel: (s.uhr.monat + n) as MonthIndex }, WELT);

describe('Suchaufträge (S-12)', () => {
  it('trifft: jede Angabe muss passen, ohne Angabe zählt alles', () => {
    const a = {
      regionId: REGION,
      objektart: 'ETW',
      preisCent: 12_000_000,
      expose: { istMieteCent: 50_000 },
    } as Parameters<typeof trifft>[0];
    expect(trifft(a, {}, 'HB')).toBe(true);
    expect(trifft(a, { abRenditeBp: 500 }, 'HB')).toBe(true);
    expect(trifft(a, { abRenditeBp: 501 }, 'HB')).toBe(false);
    expect(trifft(a, { bisPreisCent: cents(11_999_999) }, 'HB')).toBe(false);
    expect(trifft(a, { art: 'MFH' }, 'HB')).toBe(false);
    expect(trifft(a, { land: 'NDS' }, 'HB')).toBe(false);
    expect(trifft(a, { regionId: 'R99' }, 'HB')).toBe(false);
  });

  it('AK-S12-1: je Monat und Auftrag genau eine Nachricht, mit allem, was neu passt', () => {
    let s = anlegen(start(), { regionId: REGION });
    s = anlegen(s, { regionId: REGION, bisPreisCent: cents(20_000_000) });
    let gesehen = 0;
    for (let i = 0; i < 6; i++) {
      s = lauf(s, 1).stand;
      const n = Object.values(s.posteingang).filter(
        (x) => x.code === 'SUCHAUFTRAG_TREFFER' && x.monat === s.uhr.monat,
      );
      const erwartet = suchauftraege(s)
        .map((q) => trefferImMonat(s.angebote, q.kriterien, s.uhr.monat, LAND))
        .filter((t) => t.neu.length + t.gesenkt.length > 0);
      expect(n).toHaveLength(erwartet.length);
      expect(n.map((x) => [x.params.neu, x.params.gesenkt])).toEqual(
        erwartet.map((t) => [t.neu.length, t.gesenkt.length]),
      );
      expect(n.every((x) => !x.stoppt)).toBe(true);
      gesehen += n.length;
    }
    expect(gesehen).toBeGreaterThan(2);
  });

  it('ein Angebot meldet sich über acht Monate höchstens einmal', () => {
    let s = start();
    const q: Suchkriterien = { regionId: REGION, bisPreisCent: cents(18_000_000) };
    const ids: string[] = [];
    let gesenkt = 0;
    for (let i = 0; i < 8; i++) {
      s = lauf(s, 1).stand;
      const t = trefferImMonat(s.angebote, q, s.uhr.monat, LAND);
      ids.push(...t.neu, ...t.gesenkt);
      gesenkt += t.gesenkt.length;
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(gesenkt).toBeGreaterThan(0);
  });

  it('Aufträge ändern den Markt nicht: Angebote und Konto laufen gleich', () => {
    const ohne = lauf(start(), 4).stand;
    const mit = lauf(anlegen(start(), { regionId: REGION }), 4).stand;
    expect(mit.angebote).toEqual(ohne.angebote);
    expect(mit.konten).toEqual(ohne.konten);
    expect(ohne).not.toHaveProperty('suchauftraege');
  });

  it('pausiert schweigt; gelöscht hinterlässt keine Spur', () => {
    let s = anlegen(start(), { regionId: REGION });
    const id = suchauftraege(s)[0]?.id as string;
    s = tue(s, { typ: 'suchauftragAendern', auftragId: id, pausiert: true });
    expect(suchauftraege(s)[0]?.pausiert).toBe(true);
    const spaeter = lauf(s, 3).stand;
    expect(Object.values(spaeter.posteingang).some((n) => n.code === 'SUCHAUFTRAG_TREFFER')).toBe(false);
    expect(inhalt(tue(s, { typ: 'suchauftragAendern', auftragId: id, pausiert: false }))).toEqual(
      inhalt(anlegen(start(), { regionId: REGION })),
    );
    // Auch der Hash: Ein leerer Rest würde Spielstände ohne Auftrag verändern.
    const weg = inhalt(tue(s, { typ: 'suchauftragLoeschen', auftragId: id }));
    expect(weg).toEqual(inhalt(start()));
    expect(tue(s, { typ: 'suchauftragLoeschen', auftragId: id })).not.toHaveProperty('suchauftraege');
  });

  it('„Weiter anhalten“ beendet mehrere Monate am Stück, verlangt aber keine Entscheidung', () => {
    let s = anlegen(start(), { regionId: REGION });
    const id = suchauftraege(s)[0]?.id as string;
    expect(lauf(s, 6).stoppGrund).not.toBe('SUCHTREFFER');
    s = tue(s, { typ: 'suchauftragAendern', auftragId: id, haeltAn: true });
    const e = lauf(s, 6);
    expect(e.stoppGrund).toBe('SUCHTREFFER');
    expect(e.simulierteMonate).toBeLessThan(6);
    expect(lauf(e.stand, 1).simulierteMonate).toBe(1);
  });

  it('Eingaben: leer, falsch, doppelt, zu viele, unbekannt', () => {
    const code = (s: Spielstand, d: BefehlDaten) => validieren(s, befehl(s, d), WELT)?.code;
    const neu = (s: Spielstand, kriterien: Suchkriterien) =>
      code(s, { typ: 'suchauftragAnlegen', kriterien });
    let s = start();
    expect(neu(s, {})).toBe('SUCHAUFTRAG_UNGUELTIG');
    expect(neu(s, { bisPreisCent: -1 as never })).toBe('SUCHAUFTRAG_UNGUELTIG');
    expect(neu(s, { regionId: 'R99' })).toBe('SUCHAUFTRAG_UNGUELTIG');
    expect(neu(s, { regionId: REGION, land: 'HB' })).toBe('SUCHAUFTRAG_UNGUELTIG');
    expect(code(s, { typ: 'suchauftragLoeschen', auftragId: 'SA1' })).toBe('SUCHAUFTRAG_UNBEKANNT');
    s = anlegen(s, { regionId: REGION });
    expect(neu(s, { regionId: REGION })).toBe('SUCHAUFTRAG_DOPPELT');
    for (let i = 1; i < SUCHAUFTRAEGE_MAX; i++) s = anlegen(s, { bisPreisCent: cents(i * 1_000_000) });
    expect(neu(s, { art: 'MFH' })).toBe('SUCHAUFTRAEGE_VOLL');
    expect(suchauftraege(s).map((q) => q.id)).toEqual(['SA1', 'SA2', 'SA3', 'SA4', 'SA5']);
    expect(spielstandHash(s)).not.toBe(spielstandHash(start()));
  });
});
