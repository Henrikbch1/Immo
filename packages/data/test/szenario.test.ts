import { describe, expect, it } from 'vitest';
import { ladeSzenario, type SzenarioDateiFehler } from '../src/szenario.ts';

const GUT = {
  id: 'test-eins',
  schema: 1,
  titel: 'Testszenario',
  lernziele: ['ZIEL_EINS'],
  start: '2026-11',
  ende: '2027-11',
  modus: 'MODELL',
  makro: {},
  regeln: { jahrgangStart: 'DE-2026' },
  startprofil: 'S1',
  bank: 'AUTO',
  ereignisse: { dichte: 'NORMAL' },
  sichtbarkeit: { blindmodus: false },
};

function meldungen(roh: unknown): string[] {
  try {
    ladeSzenario(roh);
  } catch (e) {
    return (e as SzenarioDateiFehler).meldungen;
  }
  return [];
}

describe('Szenario-Schema', () => {
  it('nimmt eine gültige Datei an und füllt Listen mit Vorgaben', () => {
    const sz = ladeSzenario(GUT);
    expect(sz.makro.overrides).toEqual([]);
    expect(sz.ereignisse.filter).toEqual([]);
    expect(sz.seedFix).toBeUndefined();
  });

  it('lehnt fehlerhafte Dateien mit Pfad und klarer Meldung ab', () => {
    expect(meldungen({ ...GUT, start: '2026-13' })[0]).toContain('start: Monat als JJJJ-MM');
    expect(meldungen({ ...GUT, lernziele: [] })[0]).toContain('lernziele');
    expect(meldungen({ ...GUT, lernziele: ['A', 'B', 'C'] })[0]).toContain('lernziele');
    expect(meldungen({ ...GUT, lernziele: ['klein'] })[0]).toContain('GROSSBUCHSTABEN');
    expect(meldungen({ ...GUT, seedFix: 'xyz' })[0]).toContain('Seed als 32 Hexzeichen');
    expect(meldungen({ ...GUT, schema: 2 })[0]).toContain('schema');
    expect(meldungen({ ...GUT, ende: '2026-01' })[0]).toContain('ende: liegt vor dem Start');
    expect(meldungen(42)[0]).toContain('(Datei)');
  });

  it('Overrides sind Daten und werden geprüft', () => {
    const ov = { var: 'bauzins10', op: 'ADD', wert: 200, ab: '2027-03', dauer: 12, abklingBp: 3000 };
    expect(ladeSzenario({ ...GUT, makro: { overrides: [ov] } }).makro.overrides).toHaveLength(1);
    expect(meldungen({ ...GUT, makro: { overrides: [{ ...ov, var: 'zins' }] } })[0]).toContain(
      'makro.overrides.0.var',
    );
  });
});
