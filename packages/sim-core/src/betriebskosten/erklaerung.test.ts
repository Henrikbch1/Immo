import { describe, expect, it } from 'vitest';
import { nkaErklaerung } from './erklaerung.ts';

describe('Erklärung der Abrechnung (O-01)', () => {
  const positionen = [
    { art: 'WASSER' as const, betragCent: 30_000 },
    { art: 'HEIZUNG' as const, betragCent: 70_000 },
    { art: 'VERWALTUNG' as const, betragCent: 0 },
  ];

  it('Saldo ist umgelegte Kosten minus Vorauszahlungen, Posten ohne Betrag fehlen', () => {
    const k = nkaErklaerung({ positionen, vorauszahlungCent: 90_000, fristVerpasst: false });
    expect(k['nka.umlage']?.wert).toBe(100_000);
    expect(k['nka.umlage']?.herleitung.map((p) => p.schluessel)).toEqual([
      'kostenart.WASSER',
      'kostenart.HEIZUNG',
    ]);
    expect(k['nka.saldo']?.wert).toBe(10_000);
    expect(
      nkaErklaerung({ positionen, vorauszahlungCent: 120_000, fristVerpasst: false })['nka.saldo']?.wert,
    ).toBe(-20_000);
  });

  it('nach verpasster Frist entfällt die Nachzahlung, das Guthaben bleibt (INV-26)', () => {
    const nach = nkaErklaerung({ positionen, vorauszahlungCent: 90_000, fristVerpasst: true })['nka.saldo'];
    expect(nach?.wert).toBe(0);
    expect(nach?.parameter).toContain('opex.fristen.abrechnung');
    const gut = nkaErklaerung({ positionen, vorauszahlungCent: 120_000, fristVerpasst: true })['nka.saldo'];
    expect(gut?.wert).toBe(-20_000);
  });
});
