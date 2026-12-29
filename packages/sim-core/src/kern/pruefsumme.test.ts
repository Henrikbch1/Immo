import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { kalkuliere } from '../kalkulation/kalkulation.ts';
import V1_FIXTURE from '../speichern/fixtures/spielstand-v1.json' with { type: 'json' };
import V2_FIXTURE from '../speichern/fixtures/spielstand-v2.json' with { type: 'json' };
import { migriere } from '../speichern/migration.ts';
import {
  BEISPIELOBJEKT,
  REFERENZ_MONATE,
  referenzPruefsumme,
  referenzZustand,
} from '../speichern/referenz.ts';
import { spielstandHash } from '../speichern/spielstand.ts';
import { kanonisch, pruefsumme, sha256 } from './pruefsumme.ts';

describe('SHA-256 (ohne crypto)', () => {
  it('Testvektoren FIPS 180-2', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    expect(sha256('Grunderwerbsteuer € ä 🏠').length).toBe(64);
  });

  it('stimmt mit node:crypto überein (Umlaute, Emoji, lange Texte)', async () => {
    // Nur im Test: Vergleich mit der Node-Implementierung (Kern bleibt ohne Node-Typen).
    const modul: string = 'node:crypto';
    const { createHash } = await import(modul);
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 300 }), (s) => {
        expect(sha256(s)).toBe(createHash('sha256').update(s, 'utf8').digest('hex'));
      }),
      { numRuns: 300 },
    );
  });
});

describe('Kanonische Serialisierung', () => {
  it('Schlüsselreihenfolge egal, undefined weggelassen, NaN verboten', () => {
    expect(kanonisch({ b: 1, a: [1, 'x', null], c: undefined })).toBe('{"a":[1,"x",null],"b":1}');
    expect(pruefsumme({ a: 1, b: 2 })).toBe(pruefsumme({ b: 2, a: 1 }));
    expect(() => kanonisch({ a: Number.NaN })).toThrow();
  });
});

describe('Prüfsumme großer Stände (P-01)', () => {
  /** Dieselben Regeln, direkt und langsam aufgeschrieben (so rechnete die Fassung bis zum 22.12.2026). */
  function einfach(wert: unknown): string {
    if (typeof wert === 'number') return Object.is(wert, -0) ? '0' : String(wert);
    if (wert === null || typeof wert !== 'object') return JSON.stringify(wert);
    if (Array.isArray(wert)) return `[${wert.map((x) => (x === undefined ? 'null' : einfach(x))).join(',')}]`;
    const o = wert as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .filter((k) => o[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${einfach(o[k])}`)
      .join(',')}}`;
  }

  it('stückweise gerechnet wie über den ganzen Text, für beliebige Werte', () => {
    const wert = fc.anything({
      key: fc.string({ unit: 'binary', maxLength: 6 }),
      values: [
        fc.string({ unit: 'binary', maxLength: 40 }),
        fc.integer(),
        fc.double({ noNaN: true, noDefaultInfinity: true }),
        fc.boolean(),
        fc.constant(null),
        fc.constant(undefined),
      ],
      maxDepth: 4,
    });
    fc.assert(
      fc.property(fc.array(wert, { minLength: 1, maxLength: 5 }), (w) => {
        expect(kanonisch(w)).toBe(einfach(w));
        expect(pruefsumme(w)).toBe(sha256(einfach(w)));
      }),
      { numRuns: 500 },
    );
  });

  it('Texte über mehrere Stücke mit Umlauten und Emoji', () => {
    const lang = Array.from({ length: 3000 }, (_, i) => ({
      text: `Straße ${i} 🏠 "x"`,
      betrag: -i,
      z: [i, null],
    }));
    expect(pruefsumme(lang)).toBe(sha256(einfach(lang)));
  });

  it('NaN und Unendlich bleiben verboten', () => {
    expect(() => pruefsumme({ a: [1, Number.POSITIVE_INFINITY] })).toThrow(RangeError);
  });
});

describe('Golden-Hash (Determinismus, ADR 0004)', () => {
  it(`Referenzszenario über ${REFERENZ_MONATE} Monate`, () => {
    const z = referenzZustand(42);
    expect(z.monate).toHaveLength(REFERENZ_MONATE);
    // Nie einfach „aktualisieren“: Änderung nur mit benannter Ursache (CLAUDE.md, Tests).
    expect(referenzPruefsumme(42)).toBe('a04be39d2899dfced591131755c3918ec14f5ce9bdfc47d70fb0f67ee4282f17');
  });

  it('Spielstand je Schema-Version (Fixture aus Z5)', () => {
    // Schema 1: der Z5-Stand selbst, bleibt fest.
    expect(pruefsumme(V1_FIXTURE)).toBe('a66b0263636f78a04d7e831e2dcb3b17caf5415dde87c58fa7e734851d6ea545');
    // Schema 2 (Z6): neu durch die Migration v1 → v2 (meta.weltHash, makro, regionen, angebote, wissen, einstellungen).
    // Geändert in Z6 T2 (vorher 0fdf6ef4…): Die Migration setzt jetzt `makro` (vorher null) auf den vom Start bis zum
    // Monat des Fixtures nachgerechneten AR(1)-Pfad (neue Makro-Engine, 02 §2.1). Der Wert ist identisch mit dem
    // Hash desselben Spiels, neu gespielt (migration.test.ts). `referenzPruefsumme` bleibt unverändert.
    // Schema 3 (Z7): neu durch die Migration v2 → v3. Ursache: neue Felder `spieler.finanzen`, `deals`, `bank`,
    // `darlehen`, `objekte`, `merkliste`, `einstellungen.bankProfil`, `meta.schemaVersion` 3 und die drei Banken aus dem Seed (Strom `BANK`; vorher 1eed9ff2…).
    // Sonst unverändert: Fixture, Makro-Pfad und Journal sind dieselben wie in Schema 2.
    // Schema 4 (Z8): neu durch die Migration v3 → v4 (vorher 044f6133…). Ursache: neue Felder `einheiten`, `bewerber`, `mieter`,
    // `mietvertraege`, `review`, `konten.treuhand`, `einstellungen.monatsbericht` und `einstellungen.reserveSchwelleCent`,
    // `meta.schemaVersion` 4. Ohne Objekte im Fixture sind die neuen Sammlungen leer; sonst unverändert.
    // Schema 5 (Z9): neu durch die Migration v4 → v5 (vorher fad8972d…). Ursache: `makro.vpiIdx` (VPI-Niveau für Indexmieten,
    // vom Start nachgerechnet wie in einem neu gespielten Spiel) und `meta.schemaVersion` 5; sonst unverändert.
    // Schema 6 (Z10): neu durch die Migration v5 → v6 (vorher 0c5bac00…). Ursache: die neuen Felder `weg` und `abrechnungen`
    // (beide leer) und `meta.schemaVersion` 6; sonst unverändert.
    // Schema 7 (Z11): neu durch die Migration v6 → v7 (vorher 404d1d83…). Ursache: die neuen Felder `gebaeude`, `projekte`,
    // `versicherung` und `ereignisse` (alle leer) und `meta.schemaVersion` 7; sonst unverändert.
    // Schema 8 (Z12): neu durch die Migration v7 → v8 (vorher c8d5e7f5…). Ursache: die neuen Felder `steuer` und `jahresabschluss`
    // (beide leer), `spieler.steuer` (Variante A, Standard-Grenzsteuersatz, Jahresnetto) und `meta.schemaVersion` 8; sonst unverändert.
    // Schema 9 (Z13): neu durch die Migration v8 → v9 (vorher 55ac308d…). Ursache: das neue Feld `zeit` (volles AP-Budget,
    // keine Dienstleister) und `meta.schemaVersion` 9; sonst unverändert.
    // Schema 10 (Z16): neu durch die Migration v9 → v10 (vorher 4e2e4292…). Ursache: das neue Feld `verkauf` (Gutachten, Verkaufsvorgänge,
    // Abschlüsse; alle leer) und `meta.schemaVersion` 10; sonst unverändert.
    // Z17 T1: neu durch das Regime-Modell im Makropfad (vorher d034ef0a…). Ursache: `makroBis` rechnet den Pfad mit dem
    // neuen Schritt nach (Würfe 1 bis 48 statt 0 bis 47, Regime, korrelierte Innovationen, Zins-Preis-Kopplung); der Stand
    // trägt jetzt `regime` und `regimeDauer`. Sonst unverändert.
    // ZR T5: neuer Hash. Ursache ist allein `meta.schemaVersion` 11: Mit 10 eingesetzt ergibt derselbe Stand den alten Hash.
    // Z25 T4: neuer Hash. Ursache ist allein `meta.schemaVersion` 12: Mit 11 eingesetzt ergibt derselbe Stand den alten Hash.
    expect(spielstandHash(migriere(V1_FIXTURE))).toBe(
      '9d85fd2906b9a045162ab9eaa0fa8e8e2f0fc6642c17f81f8ddf43d40bd4b697',
    );
    // Schema 2 (Fixture aus Z6, vor Z7 erzeugt) ergibt über v2 → v3 → … → v10 denselben Stand, bis auf den Makropfad:
    // die Fixture trägt den gespeicherten Pfad des P3-Modells (ohne Regime), die Migration rechnet ihn nicht neu (Z17 T1).
    expect(spielstandHash(migriere(V2_FIXTURE))).toBe(
      '6185d4bb139f3e3002ce4193cced82dfd4b1abb75b04cf82f660d59cbd7633ec',
    );
  });

  it('gleiche Eingabe → gleiche Prüfsumme, anderer Seed → andere', () => {
    expect(referenzPruefsumme(7)).toBe(referenzPruefsumme(7));
    expect(referenzPruefsumme(7)).not.toBe(referenzPruefsumme(8));
  });

  it('Node = Browser: Prüfsumme der Demo-Seite mit Beispielobjekt (in Chromium gemessen, Z2)', () => {
    const eingabe = { ...BEISPIELOBJEKT, maklerSatz: null };
    const r = kalkuliere(eingabe);
    expect(pruefsumme({ eingabe, kennzahlen: r.kennzahlen })).toBe(
      '4c230e895411078b24e48ddca9682e88a460ee7fb21ee62be220aba7df0ccb56',
    );
  });
});
