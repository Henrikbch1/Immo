import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { monthIndex } from '../kern/kalender.ts';
import { replayWert } from '../makro/replay.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { weltMit } from '../testhelfer/bestand.ts';
import { testReihen } from '../testhelfer/reihen.ts';
import type { Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { monatAusText, pruefeSzenario, spielAusSzenario, szenarioHash } from './start.ts';
import type { SzenarioDaten, SzenarioFehler } from './typen.ts';

const WELT = weltMit();
const REIHEN = testReihen();
const WELT_R: Welt = { ...WELT, marktreihen: REIHEN };
const LEER = { overrides: [], schocks: [] };
const ERSATZ = {
  jahrgangStart: 'DE-2021',
  politik: ['test-politik'],
  ersatz: [
    {
      bereich: 'EST_TARIF',
      durch: 'DE-2026',
      luecke: 'LR-22',
      text: 'Tarif 2026 statt des damaligen Tarifs',
    },
    {
      bereich: 'MIETRECHT',
      durch: 'DE-2026',
      luecke: 'LR-40',
      text: 'aktuelle Verordnungen ab ihrem Beginn',
    },
  ],
} as const;

function historisch(teil: Partial<SzenarioDaten> = {}): SzenarioDaten {
  return basis({
    id: 'test-hist',
    start: '2021-02',
    ende: '2022-12',
    modus: 'HISTORISCH',
    regeln: ERSATZ,
    ...teil,
  });
}
const SEED = '00112233445566778899aabbccddeeff';
const FIX = 'c2c2c2c2000000000000000000000102';

function basis(teil: Partial<SzenarioDaten> = {}): SzenarioDaten {
  return {
    id: 'test',
    schema: 1,
    titel: 'Testszenario',
    lernziele: ['ZIEL_EINS'],
    start: '2026-11',
    ende: '2027-11',
    modus: 'MODELL',
    makro: { overrides: [], schocks: [] },
    regeln: { jahrgangStart: 'DE-2026', politik: [] },
    startprofil: 'S1',
    bank: 'AUTO',
    ereignisse: { filter: [], dichte: 'NORMAL' },
    sichtbarkeit: { blindmodus: false },
    ...teil,
  };
}

describe('Start aus einem Szenario', () => {
  it('das freie Spiel ist ein Spezialfall: gleicher Hash ohne und mit Szenario-Grundwerten, abgesehen vom Szenario-Eintrag', () => {
    const frei = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
    const sz = spielAusSzenario(basis(), WELT, SEED);
    const { szenario, ...meta } = sz.meta;
    expect(szenario?.id).toBe('test');
    expect(spielstandHash({ ...sz, meta } as Spielstand)).toBe(spielstandHash(frei));
  });

  it('ohne seedFix gilt der Spiel-Seed, mit seedFix der feste', () => {
    expect(spielAusSzenario(basis(), WELT, SEED).meta.seed).toBe(SEED);
    expect(spielAusSzenario(basis({ seedFix: FIX }), WELT, SEED).meta.seed).toBe(FIX);
  });

  it('Hilfestufe, Profil und Bank kommen aus der Datei', () => {
    const s = spielAusSzenario(basis({ startprofil: 'S2', hilfestufe: 1, bank: 'A' }), WELT, SEED);
    expect(s.spieler.profilId).toBe('S2');
    expect(s.einstellungen.hilfestufe).toBe(1);
  });

  it('Overrides und Schocks sind Daten und wirken im Marktpfad', () => {
    const ohne = spielAusSzenario(basis(), WELT, SEED);
    const mit = spielAusSzenario(
      basis({
        makro: {
          regimeStart: 'STRESS',
          overrides: [{ var: 'bauzins10', op: 'ADD', wert: 300, ab: '2026-12', dauer: 6, abklingBp: 0 }],
          schocks: [{ typ: 'PREISKORREKTUR', ab: '2027-02' }],
        },
      }),
      WELT,
      SEED,
    );
    expect(mit.makro?.regime).toBe('STRESS');
    expect(mit.makro?.overrides).toHaveLength(2);
    let a = ohne;
    let b = mit;
    for (let i = 0; i < 4; i++) {
      a = monatsSchritt(a, WELT);
      b = monatsSchritt(b, WELT);
    }
    expect(b.makro?.bauzins10Bp ?? 0).toBeGreaterThan(a.makro?.bauzins10Bp ?? 0);
  });

  it('der Szenario-Hash steht im Spielstand und ändert sich bei jeder Dateiänderung', () => {
    const a = spielAusSzenario(basis(), WELT, SEED);
    const b = spielAusSzenario(basis({ titel: 'Anderer Titel' }), WELT, SEED);
    expect(a.meta.szenario?.hash).toBe(szenarioHash(basis()));
    expect(a.meta.szenario?.hash).not.toBe(b.meta.szenario?.hash);
    expect(a.meta.szenario?.endeMonat).toBe(monthIndex(2027, 11));
  });

  it('Speichern und Laden ergeben denselben Hash (INV-23)', () => {
    const s = spielAusSzenario(basis({ seedFix: FIX }), WELT, SEED);
    const geladen = JSON.parse(JSON.stringify(s)) as Spielstand;
    expect(spielstandHash(geladen)).toBe(spielstandHash(s));
  });

  it('HISTORISCH ohne Marktreihen: Fehler DATEN mit jeder fehlenden Reihe', () => {
    const sz = historisch();
    try {
      pruefeSzenario(sz, null);
      expect.unreachable();
    } catch (e) {
      expect((e as SzenarioFehler).code).toBe('DATEN');
      expect((e as SzenarioFehler).details).toHaveLength(4);
      expect((e as SzenarioFehler).details[0]).toContain('keine Reihe im Datenpaket');
    }
    try {
      pruefeSzenario(historisch({ ende: '2023-12' }), REIHEN);
      expect.unreachable();
    } catch (e) {
      expect((e as SzenarioFehler).details).toEqual(['Häuserpreisindex: kein Wert ab 12/2023']);
    }
  });

  it('HISTORISCH ohne erklärten Ersatz: Fehler REGELSTAND nennt den Bereich und ab wann er abgedeckt ist', () => {
    try {
      pruefeSzenario(historisch({ regeln: { jahrgangStart: 'DE-2021', politik: [] } }), REIHEN);
      expect.unreachable();
    } catch (e) {
      expect((e as SzenarioFehler).code).toBe('REGELSTAND');
      expect((e as SzenarioFehler).details.join(' ')).toContain('Einkommensteuertarif');
      expect((e as SzenarioFehler).details.join(' ')).toContain('Landesverordnungen');
    }
    expect(() =>
      pruefeSzenario(historisch({ regeln: { ...ERSATZ, jahrgangStart: 'DE-2022' } }), REIHEN),
    ).toThrow(/passt nicht zum Start/);
  });

  it('HISTORISCH startet im Startmonat mit den Werten der Reihe, Bank A vor 2023, Regionen auf dem historischen Niveau', () => {
    const s = spielAusSzenario(historisch(), WELT_R, SEED, [
      { id: 'test-politik', phase: 'INKRAFT', monat: '2021-04' },
      { id: 'andere', phase: 'INKRAFT', monat: '2021-04' },
    ]);
    expect(s.uhr.monat).toBe(monthIndex(2021, 2));
    expect(s.meta.startMonat).toBe(monthIndex(2021, 2));
    expect(s.makro?.bauzins10Bp).toBe(120);
    expect(s.meta.szenario?.replayBis).toBe(monthIndex(2022, 12));
    expect(s.meta.szenario?.reihenHash).toMatch(/^[0-9a-f]+$/);
    expect(s.meta.szenario?.politik).toEqual([
      { id: 'test-politik', phase: 'INKRAFT', monat: monthIndex(2021, 4) },
    ]);
    expect(Object.values(s.bank.banken).every((b) => b.profil === 'A')).toBe(true);
    const region = Object.values(s.regionen)[0];
    expect(region?.preisIdx).toBe(s.makro?.preisIdxNat);
    expect(region?.preisIdx).not.toBe(10_000);
    expect(Object.values(s.posteingang).some((n) => n.code === 'MARKTLAGE')).toBe(true);
  });

  it('Replay: der Bauzins im Spiel folgt der Reihe Monat für Monat; GEMISCHT wechselt danach aufs Modell', () => {
    let s = spielAusSzenario(
      historisch({ modus: 'GEMISCHT', makro: { ...LEER, replayBis: '2022-06' } }),
      WELT_R,
      SEED,
    );
    for (let i = 0; i < 17; i++) {
      s = monatsSchritt(s, WELT_R);
      if (s.uhr.monat <= monthIndex(2022, 6))
        expect(s.makro?.bauzins10Bp).toBe(replayWert(REIHEN.bauzins10, s.uhr.monat));
    }
    expect(s.uhr.monat).toBe(monthIndex(2022, 7));
    expect(s.makro?.bauzins10Bp).not.toBe(replayWert(REIHEN.bauzins10, s.uhr.monat));
    const nachrichten = Object.values(s.posteingang);
    expect(nachrichten.filter((n) => n.code === 'MARKTLAGE').map((n) => n.monat)).toContain(
      monthIndex(2021, 4),
    );
    expect(
      nachrichten.filter((n) => n.code === 'MARKTLAGE').every((n) => n.monat <= monthIndex(2022, 6)),
    ).toBe(true);
  });

  it('Replay ohne Reihen in der Welt bricht ab statt still weiterzurechnen', () => {
    const s = spielAusSzenario(historisch(), WELT_R, SEED);
    expect(() => monatsSchritt(s, WELT)).toThrow(/ohne Marktreihen/);
  });

  it('Hash je Szenario ist reproduzierbar (gleicher Seed, gleiche Reihen)', () => {
    const lauf = () => {
      let s = spielAusSzenario(historisch(), WELT_R, SEED);
      for (let i = 0; i < 6; i++) s = monatsSchritt(s, WELT_R);
      return spielstandHash(s);
    };
    expect(lauf()).toBe(lauf());
  });

  it('anderer Startmonat, anderer Rechtsstand und Ereignis-Filter sind typisierte Fehler', () => {
    const code = (sz: SzenarioDaten) => {
      try {
        pruefeSzenario(sz);
      } catch (e) {
        return (e as SzenarioFehler).code;
      }
      return null;
    };
    expect(code(basis({ start: '2027-03' }))).toBe('START');
    expect(code(basis({ regeln: { jahrgangStart: 'DE-2021', politik: [] } }))).toBe('REGELSTAND');
    expect(code(basis({ ereignisse: { filter: ['X'], dichte: 'NORMAL' } }))).toBe('EREIGNISSE');
    expect(code(basis({ ereignisse: { filter: [], dichte: 'HOCH' } }))).toBe('EREIGNISSE');
  });

  it('Monatstext muss JJJJ-MM sein', () => {
    expect(monatAusText('2026-11')).toBe(monthIndex(2026, 11));
    expect(() => monatAusText('2026-13')).toThrow(RangeError);
  });
});
