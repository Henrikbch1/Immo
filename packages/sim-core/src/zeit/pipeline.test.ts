import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { spielerEngine } from '../spieler/engine.ts';
import type { Engine } from './engine.ts';
import { weiter } from './monat.ts';
import { ENGINES, pruefeInvarianten, schrittliste } from './pipeline.ts';

const SEED = '00112233445566778899aabbccddeeff';

/** Wendet gültige Befehle an (ungültige werden übersprungen) und geht einen Monat weiter. */
function anwendenUndWeiter(stand: Spielstand, daten: BefehlDaten[]): Spielstand {
  let s = stand;
  for (const d of daten) {
    const b = befehl(s, d);
    if (!validieren(s, b)) s = anwenden(s, b);
  }
  return weiter(s, { typ: 'MONAT' }).stand;
}

describe('Pipeline-Registrierung', () => {
  it('sortiert Schritte nach Teil und Nummer, bei gleicher Id nach Listenreihenfolge', () => {
    const e = (id: string, ...ids: `${'A' | 'B'}${number}`[]): Engine => ({
      id,
      schritte: ids.map((i) => ({ id: i, lauf: () => {} })),
    });
    const liste = schrittliste([e('x', 'B05', 'A14'), e('y', 'A02', 'A14', 'B01')]);
    expect(liste.map((s) => `${s.engine}:${s.id}`)).toEqual(['y:A02', 'x:A14', 'y:A14', 'y:B01', 'x:B05']);
  });

  it('Spieler-Engine liefert die Schritte von 02 §1.5 in dieser Reihenfolge', () => {
    expect(schrittliste([spielerEngine]).map((s) => s.id)).toEqual(['A01', 'A13', 'A14', 'B05', 'B08']);
  });

  it('registrierte Engines: Makro B02 vor Region B03 vor Angeboten B07 vor Akquise B08 (02 §1.5)', () => {
    expect(schrittliste(ENGINES).map((s) => s.id)).toEqual([
      // ZR: Akquise schließt Besichtigungstermine im selben Schritt, seit Z25 auch liegen gebliebene Unterlagen.
      'A01',
      'A01',
      'A01',
      'A02',
      'A02',
      'A03',
      'A03',
      'A03',
      'A03',
      'A04',
      'A04',
      'A04',
      'A05',
      'A06',
      'A07',
      'A07',
      'A08',
      // ZF: Mängel nach der Versammlung im selben Schritt.
      'A09',
      'A09',
      'A10',
      'A10',
      'A11',
      'A13',
      'A13',
      'A14',
      'A15',
      'A15',
      // Netzwerk (02 §2.7): Geschäfte und Verfall am Monatsende, Hinweise nach dem Angebotsmarkt.
      'A15',
      'A16',
      'B02',
      'B03',
      'B05',
      'B05',
      'B05',
      'B05',
      'B06',
      'B06',
      'B06',
      'B06',
      'B07',
      'B07',
      'B08',
      'B08',
      // ZP: Suchaufträge nach dem Angebotsmarkt.
      'B08',
      'B15',
    ]);
    expect(
      schrittliste(ENGINES)
        .filter((s) => s.id === 'B07')
        .map((s) => s.engine),
    ).toEqual(['angebote', 'netzwerk']);
    expect(
      schrittliste(ENGINES)
        .filter((s) => s.id === 'B08')
        .map((s) => s.engine),
    ).toEqual(['spieler', 'akquise', 'suchauftrag']);
  });

  it('neue Engine mit einer Zeile: Schritt bucht und meldet über den Kontext', () => {
    const extra: Engine = {
      id: 'test',
      schritte: [
        {
          id: 'A05',
          lauf: ({ buche, rng, s, monat }) => {
            buche({ art: 'KORREKTUR', betragCent: rng('MACRO', monat).ganz(1, 100) });
            expect(s.konten.giroCent).toBeGreaterThan(-1);
          },
        },
      ],
    };
    const liste = schrittliste([spielerEngine, extra]);
    expect(liste.map((s) => s.id)).toEqual(['A01', 'A05', 'A13', 'A14', 'B05', 'B08']);
  });
});

describe('Invarianten', () => {
  it('gelten nach jedem Monat über 120 Monate', () => {
    let s = neuesSpiel({ profilId: 'S4', seed: SEED });
    for (let i = 0; i < 120; i++) {
      s = anwendenUndWeiter(s, []);
      expect(pruefeInvarianten(s)).toEqual([]);
    }
  });

  it('melden eine Verletzung mit Engine und Invariante', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    const kaputt: Spielstand = { ...s, konten: { ...s.konten, giroCent: s.konten.giroCent + 1 } };
    expect(pruefeInvarianten(kaputt)[0]).toContain('spieler/konto-gleich-journal');
  });
});

const befehlsDaten: fc.Arbitrary<BefehlDaten> = fc.oneof(
  fc
    .integer({ min: 1, max: 300_000 })
    .map((neuCent): BefehlDaten => ({ typ: 'lebenshaltungAnpassen', neuCent })),
  fc
    .constantFrom('WILLKOMMEN-0', 'unbekannt')
    .map((nachrichtId): BefehlDaten => ({ typ: 'nachrichtLesen', nachrichtId })),
);

describe('Determinismus', () => {
  it('gleicher Seed, gleiche Befehle: gleicher Hash (50 Befehlsfolgen)', () => {
    const lauf = (profil: 'S1' | 'S4', folge: BefehlDaten[][]): string => {
      let s = neuesSpiel({ profilId: profil, seed: SEED });
      for (const monatsBefehle of folge) {
        s = anwendenUndWeiter(s, monatsBefehle);
        expect(pruefeInvarianten(s)).toEqual([]);
      }
      return spielstandHash(s);
    };
    fc.assert(
      fc.property(
        fc.constantFrom('S1' as const, 'S4' as const),
        fc.array(fc.array(befehlsDaten, { maxLength: 3 }), { minLength: 1, maxLength: 24 }),
        (profil, folge) => {
          expect(lauf(profil, folge)).toBe(lauf(profil, folge));
        },
      ),
      { numRuns: 50 },
    );
  });
});
