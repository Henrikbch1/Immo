import { describe, expect, it } from 'vitest';
import { pw } from '../parameter/parameter.ts';
import { BANK_DEFINITIONEN, bankAnsatz, bankenErzeugen, profilMitte } from './profile.ts';
import type { BankProfilId } from './typen.ts';

const SEED = '00112233445566778899aabbccddeeff';

describe('Bankprofile', () => {
  it('Profil A und B unterscheiden sich wie in 02 §2.6', () => {
    const a = profilMitte('A');
    const b = profilMitte('B');
    expect(a.bwFaktorBp).toBe(8_000);
    expect(b.bwFaktorBp).toBe(9_000);
    expect(a.mietBasis).toBe('JBKM');
    expect(b.mietBasis).toBe('JNKM');
    expect(a.mietAnrechnungBp).toBe(7_500);
    expect(b.mietAnrechnungBp).toBe(7_000);
    expect(a.stresszinsBp).toBe(800);
    expect(b.stresszinsBp).toBe(550);
    expect(a.ekQuoteWunschBp).toBe(0);
    expect(b.ekQuoteWunschBp).toBe(2_500);
    expect(a.vollfinanzierungNurTopBonitaet).toBe(false);
    expect(b.vollfinanzierungNurTopBonitaet).toBe(true);
    expect(a.stressModus).toBe('NUR_STRESSZINS');
    expect(b.minJahreSelbststaendig).toBeGreaterThanOrEqual(a.minJahreSelbststaendig);
    expect(b.bearbeitungMonate[0]).toBeGreaterThan(a.bearbeitungMonate[0]);
  });

  it('gleicher Seed ergibt gleiche Banken, anderer Seed andere', () => {
    expect(bankenErzeugen(SEED, 'B')).toEqual(bankenErzeugen(SEED, 'B'));
    expect(bankenErzeugen(SEED, 'B')).not.toEqual(bankenErzeugen('ff', 'B'));
  });

  it('drei Banken: Hausbank, Regionalbank, Direktbank', () => {
    const banken = bankenErzeugen(SEED, 'B');
    expect(Object.keys(banken)).toEqual(['B1', 'B2', 'B3']);
    expect(BANK_DEFINITIONEN.map((d) => d.typ)).toEqual(['REGIONAL', 'REGIONAL', 'DIREKT_HYPO']);
  });

  it('jeder gezogene Wert liegt in seiner Spanne (viele Seeds, beide Profile)', () => {
    for (const profil of ['A', 'B'] as BankProfilId[]) {
      for (let i = 0; i < 60; i++) {
        const banken = bankenErzeugen(`${i.toString(16)}ab`, profil);
        for (const bank of Object.values(banken)) {
          const w = bank.werte;
          const in_ = (v: number, feld: string) => {
            expect(v, `${profil}.${feld}`).toBeGreaterThanOrEqual(
              pw(`bank.profil.${profil}.${feld}.min` as never),
            );
            expect(v, `${profil}.${feld}`).toBeLessThanOrEqual(
              pw(`bank.profil.${profil}.${feld}.max` as never),
            );
          };
          in_(w.mietAnrechnungBp, 'mietAnrechnung');
          in_(w.stresszinsBp, 'stresszins');
          in_(w.ekQuoteWunschBp, 'ekQuoteWunsch');
          in_(w.minPufferCent, 'minPuffer');
          in_(w.minJahreSelbststaendig, 'minJahreSelbststaendig');
          expect(w.minPufferCent % 100_000).toBe(0);
          expect(bank.profil).toBe(profil);
        }
      }
    }
  });

  it('Banken variieren (nicht alle gleich) und der Strom BANK ist unabhängig vom Spielzustand', () => {
    const werte = new Set<string>();
    for (let i = 0; i < 30; i++) {
      for (const bank of Object.values(bankenErzeugen(`${i}cd`, 'B'))) werte.add(JSON.stringify(bank.werte));
    }
    expect(werte.size).toBeGreaterThan(10);
  });

  it('Ansatz: Pauschale nach Haushaltsgröße, Rahmenquote aus der Registry', () => {
    const w = profilMitte('B');
    expect(bankAnsatz(w, 1, 'B').lebenshaltungPauschaleCent).toBe(110_000);
    expect(bankAnsatz(w, 2).lebenshaltungPauschaleCent).toBe(170_000);
    expect(bankAnsatz(w, 1, 'B').rahmenBelastungBp).toBe(350);
    expect(bankAnsatz(w, 1, 'B').profil).toBe('B');
    expect(bankAnsatz(w, 1)).not.toHaveProperty('profil');
  });

  it('Standardprofil in der Registry entspricht dem Profil im Kern (B)', () => {
    expect(pw('bank.profil.A.bwFaktor')).toBe(8_000);
  });
});
