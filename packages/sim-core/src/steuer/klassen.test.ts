import { describe, expect, it } from 'vitest';
import { BUCHUNGS_ARTEN } from '../buch/arten.ts';
import { ERHALTUNGS_ARTEN, STEUER_KLASSE, VV_ARTEN } from './klassen.ts';

describe('Steuerliche Klasse je Buchungsart', () => {
  it('jede Buchungsart hat genau eine Klasse, keine Klasse ohne Art', () => {
    expect(Object.keys(STEUER_KLASSE).sort()).toEqual([...BUCHUNGS_ARTEN].sort());
    for (const a of BUCHUNGS_ARTEN) {
      expect(['EINNAHME', 'WK_SOFORT', 'ERHALTUNG', 'ANSCHAFFUNG', 'NICHT_SOFORT', 'NIE']).toContain(
        STEUER_KLASSE[a],
      );
    }
  });

  it('Tilgung und Darlehen nie, Zinsen sofort, Rücklagenzuführung nicht sofort (LR-31)', () => {
    expect(STEUER_KLASSE.TILGUNG).toBe('NIE');
    expect(STEUER_KLASSE.DARLEHEN_AUSZAHLUNG).toBe('NIE');
    expect(STEUER_KLASSE.ZINS_DARLEHEN).toBe('WK_SOFORT');
    expect(STEUER_KLASSE.HAUSGELD_RUECKLAGE_ZUFUEHRUNG).toBe('NICHT_SOFORT');
    expect(STEUER_KLASSE.MIETE_KALT).toBe('EINNAHME');
    expect(STEUER_KLASSE.EST_BESCHEID).toBe('NIE');
  });

  it('Kaufpreis und Nebenkosten gehen nur über die AfA, Gehalt und Lebenshaltung berühren V+V nie', () => {
    for (const a of ['KAUFPREIS', 'GREST', 'NOTAR_GRUNDBUCH', 'MAKLER_KAUF'] as const)
      expect(STEUER_KLASSE[a]).toBe('ANSCHAFFUNG');
    for (const a of ['GEHALT', 'LEBENSHALTUNG', 'START', 'KORREKTUR'] as const) {
      expect(STEUER_KLASSE[a]).toBe('NIE');
      expect(VV_ARTEN).not.toContain(a);
    }
  });

  it('die Erhaltungsarten sind Instandhaltung, Modernisierung, Sonderumlage und Förderzuschuss', () => {
    expect([...ERHALTUNGS_ARTEN].sort()).toEqual([
      'FOERDERZUSCHUSS',
      'INSTANDHALTUNG',
      'MODERNISIERUNG',
      'SONDERUMLAGE',
    ]);
  });
});
