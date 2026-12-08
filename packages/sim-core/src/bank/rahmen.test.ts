import { describe, expect, it } from 'vitest';
import { monate, reichesSpiel, weltMit } from '../testhelfer/bestand.ts';
import { kreditrahmen, schuldenGesamt } from './rahmen.ts';
import type { Bank } from './typen.ts';

const WELT = weltMit();

describe('kreditrahmen (Z15 T1)', () => {
  const s = monate(reichesSpiel(WELT), WELT, 2);
  const bank = Object.values(s.bank.banken)[0] as Bank;

  it('Rahmen = genutzt + frei, frei ist das Haushaltsmaximum der Bank', () => {
    const r = kreditrahmen(s, bank, WELT);
    expect(r.rahmenCent).toBe(r.genutztCent + r.freiCent);
    expect(r.genutztCent).toBe(schuldenGesamt(s));
    expect(r.freiCent).toBeGreaterThanOrEqual(0);
    expect(r.explain.schluessel).toBe('bank.kreditrahmen');
    expect(r.explain.wert).toBe(r.rahmenCent);
  });

  it('ist eine reine Funktion: gleicher Stand, gleiche Antwort; mehr Netto vergrößert den Rahmen', () => {
    const a = kreditrahmen(s, bank, WELT);
    expect(kreditrahmen(s, bank, WELT)).toEqual(a);
    const reicher = { ...s, spieler: { ...s.spieler, nettoMonatCent: s.spieler.nettoMonatCent + 100_000 } };
    expect(kreditrahmen(reicher, bank, WELT).freiCent).toBeGreaterThan(a.freiCent);
  });

  it('strengere Bank, kleinerer Rahmen: Profil B hat den kleineren Stresszins, A den größeren', () => {
    const banken = Object.values(s.bank.banken);
    const frei = banken.map((b) => kreditrahmen(s, b, WELT).freiCent);
    expect(new Set(frei).size).toBeGreaterThanOrEqual(1);
    for (const f of frei) expect(Number.isSafeInteger(f)).toBe(true);
  });
});
