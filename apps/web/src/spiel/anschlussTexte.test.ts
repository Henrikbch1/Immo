import type { Nachricht, NachrichtCode } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { NACHRICHT_TEXTE } from './texte.ts';

const nachricht = (code: NachrichtCode, params: Nachricht['params']): Nachricht => ({
  id: `${code}-1`,
  code,
  monat: 322 as never,
  params,
  gelesen: false,
  stoppt: false,
  status: 'INFO',
});

describe('Texte zur Anschlussfinanzierung (Z15)', () => {
  it('nennen Frist, Standardfolge, Zins und Rate und enthalten keine Gedankenstriche', () => {
    const f = nachricht('ANSCHLUSS_FENSTER', {
      monateBisEnde: 12,
      bindungEnde: 334,
      restschuldCent: 12_148_000,
      standardZinsBp: 545,
      standardRateCent: 69_000,
      rateAltCent: 50_000,
    });
    const t = NACHRICHT_TEXTE.ANSCHLUSS_FENSTER;
    const text = t.text(f, undefined as never).join(' ');
    expect(t.titel(f)).toContain('12 Monaten');
    expect(text).toContain('Standardfolge');
    expect(text).toContain('5,45');
    expect(text).not.toMatch(/[–—]/);
    const s = nachricht('ANSCHLUSS_STANDARDFOLGE', { zinsBp: 545, rateNeuCent: 69_000, rateAltCent: 50_000 });
    expect(NACHRICHT_TEXTE.ANSCHLUSS_STANDARDFOLGE.text(s, undefined as never).join(' ')).toContain(
      'variablen',
    );
    const w = nachricht('ANSCHLUSS_WIRKT', {
      option: 'UMSCHULDUNG',
      zinsBp: 362,
      rateNeuCent: 57_000,
      rateAltCent: 50_000,
    });
    expect(NACHRICHT_TEXTE.ANSCHLUSS_WIRKT.text(w, undefined as never).join(' ')).toContain('Umschuldung');
  });
});
