import { describe, expect, it } from 'vitest';
import { einheitSicht, miethistorie, zahlungsreihe } from './ansicht.ts';
import { vermieteteWohnung, WELT_BREMEN } from './testHilfe.ts';
import { zahlungsSatz } from './Zahlungsleiste.tsx';

describe('einheitSicht: Zahlungen und Miethistorie aus dem Journal', () => {
  it('zahlungstreuer Mieter: zwölf Monate voll bezahlt, Soll ist Kaltmiete plus Vorauszahlung', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const sicht = einheitSicht(s, 'E1');
    const mv = s.mietvertraege.MV1;
    if (!sicht || !mv) throw new Error('E1');
    expect(sicht.zahlungen.length).toBeGreaterThanOrEqual(12);
    expect(sicht.zahlungen.length).toBeLessThanOrEqual(24);
    for (const z of sicht.zahlungen) {
      expect(z.sollCent).toBe(mv.kaltmieteCent + mv.bkVorauszahlungCent);
      expect(z.stand).toBe('VOLL');
    }
    expect(zahlungsSatz(sicht.zahlungen)).toContain('voll bezahlt');
  });

  it('ohne Eingang im Journal ist der Monat ein Ausfall, ein Teilbetrag ist teilweise', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const mv = s.mietvertraege.MV1;
    if (!mv) throw new Error('MV1');
    const letzter = s.uhr.monat - 1;
    const vorletzter = s.uhr.monat - 2;
    const journal = s.journal
      .filter((b) => !(b.monat === letzter && b.einheitId === 'E1'))
      .map((b) =>
        b.monat === vorletzter && b.einheitId === 'E1' && b.art === 'MIETE_KALT'
          ? { ...b, betragCent: b.betragCent - 1_000 }
          : b,
      );
    const reihe = zahlungsreihe({ ...s, journal }, mv);
    expect(reihe.at(-1)?.stand).toBe('AUSFALL');
    expect(reihe.at(-2)?.stand).toBe('TEIL');
    expect(zahlungsSatz(reihe)).toMatch(/1 teilweise, 1 ohne Zahlung/);
  });

  it('Miethistorie: Beginn und jede Erhöhung mit Änderung', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const mv = s.mietvertraege.MV1;
    if (!mv) throw new Error('MV1');
    expect(miethistorie(mv)).toEqual([
      { ab: mv.beginn, kaltmieteCent: mv.kaltmieteCent, aenderungCent: null },
    ]);
    const erhoeht = {
      ...mv,
      historie: [
        { ab: mv.beginn, kaltmieteCent: mv.kaltmieteCent },
        { ab: s.uhr.monat, kaltmieteCent: (mv.kaltmieteCent + 2_000) as never },
      ],
    };
    expect(miethistorie(erhoeht)[1]?.aenderungCent).toBe(2_000);
  });
});
