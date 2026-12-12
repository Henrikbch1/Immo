import { describe, expect, it } from 'vitest';
import { ARTEN, BUCHUNGS_ARTEN, DARLEHENS_ARTEN, KNK_ARTEN } from './arten.ts';

describe('Buchungsarten (02 §1.3)', () => {
  it('jede Art genau einmal klassifiziert', () => {
    expect(new Set(BUCHUNGS_ARTEN).size).toBe(BUCHUNGS_ARTEN.length);
    expect(Object.keys(ARTEN).sort()).toEqual([...BUCHUNGS_ARTEN].sort());
    for (const a of BUCHUNGS_ARTEN) {
      expect(['OPERATIV', 'FINANZIERUNG', 'INVESTITION', 'PRIVAT']).toContain(ARTEN[a].stufe);
    }
  });

  it('externe Quellen: Startkapital, Gehalt, Darlehensauszahlung und Miete samt Vorauszahlung (INV-02)', () => {
    const extern = BUCHUNGS_ARTEN.filter((a) => ARTEN[a].externeQuelle);
    expect(extern.sort()).toEqual([
      'BK_VORAUSZAHLUNG',
      'DARLEHEN_AUSZAHLUNG',
      // Z12: Erstattung des Finanzamts (Nachzahlungen sind Abflüsse).
      'EST_BESCHEID',
      // Z17: Familiendarlehen und Nebenjob (weiter unten) als Optionen der Krise.
      'FAMILIENDARLEHEN',
      // Z11: Zuschuss zu einer Maßnahme (BEG).
      'FOERDERZUSCHUSS',
      'GEHALT',
      // Z10: Guthaben der WEG-Jahresabrechnung und Nachzahlung des Mieters aus der Nebenkostenabrechnung.
      'HAUSGELD_SPITZE',
      'MIETE_KALT',
      'NEBENJOB',
      'NKA_SALDO',
      'START',
      // Z16: Kaufpreis des Verkaufs beim Vollzug.
      'VERKAUF_ERLOES',
      // Z11: Leistung des Versicherers nach der Regulierung.
      'VERSICHERUNG_LEISTUNG',
    ]);
  });

  it('Darlehensarten sind Finanzierung, Kaufnebenkosten Investition', () => {
    for (const a of DARLEHENS_ARTEN) expect(ARTEN[a].stufe).toBe('FINANZIERUNG');
    for (const a of KNK_ARTEN) expect(ARTEN[a].stufe).toBe('INVESTITION');
  });
});
