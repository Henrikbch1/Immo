import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { monthIndex } from '../kern/kalender.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { weltMit } from '../testhelfer/bestand.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { monatAusText, pruefeSzenario, spielAusSzenario, szenarioHash } from './start.ts';
import { type SzenarioDaten, SzenarioFehler } from './typen.ts';

const WELT = weltMit();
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

  it('HISTORISCH und GEMISCHT liefern den typisierten Fehler „ab Z19“', () => {
    for (const modus of ['HISTORISCH', 'GEMISCHT'] as const) {
      expect(() => pruefeSzenario(basis({ modus }))).toThrowError(SzenarioFehler);
      try {
        spielAusSzenario(basis({ modus }), WELT, SEED);
      } catch (e) {
        expect((e as SzenarioFehler).code).toBe('AB_Z19');
      }
    }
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
