import { cents, type ErsteMiete } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { satz } from './ErsteMiete.tsx';

const basis: ErsteMiete = {
  objektId: 'O1',
  mieteCent: cents(120_000),
  kostenCent: cents(-30_000),
  rateCent: cents(-75_000),
  tilgungCent: cents(-25_000),
  rateFolgt: true,
  bleibtCent: cents(15_000),
};

describe('Satz zur ersten Miete', () => {
  it('nennt, was übrig bleibt oder was du drauflegst', () => {
    expect(satz(basis)).toBe('Von 1.200\u00a0€ bleiben dir nach Kosten und Rate 150\u00a0€ im Monat.');
    expect(satz({ ...basis, bleibtCent: cents(-5_000) })).toBe(
      '1.200\u00a0€ sind eingegangen. Nach Kosten und Rate legst du 50\u00a0€ im Monat drauf.',
    );
  });

  it('spricht ohne Darlehen nicht von einer Rate', () => {
    expect(satz({ ...basis, rateCent: cents(0), tilgungCent: cents(0), bleibtCent: cents(90_000) })).toBe(
      'Von 1.200\u00a0€ bleiben dir nach den Kosten 900\u00a0€ im Monat.',
    );
  });
});
