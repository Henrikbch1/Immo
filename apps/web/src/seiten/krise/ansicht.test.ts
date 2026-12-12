import { krisenZustand, type Spielstand } from '@immo/sim-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { bucheSofort } from '../../../../../packages/sim-core/src/buch/konto.ts';
import { MPB_GILT, monate, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { bankSchritte, krisenAnsicht, krisenBanner, lehren, optionsKarten, zeitstrahl } from './ansicht.ts';

const welt = weltMit(MPB_GILT);
let basis: Spielstand;
beforeAll(() => {
  basis = standMitDarlehen(welt, 24);
});
const mitKonto = (s: Spielstand, giroCent: number): Spielstand =>
  bucheSofort(s, { art: 'KORREKTUR', betragCent: giroCent - s.konten.giroCent });

describe('Krisenansicht (O-08)', () => {
  it('gesunder Stand: Stufe 0, kein Banner, Bank bedient das Darlehen', () => {
    const a = krisenAnsicht(basis, welt);
    expect(a.stufeNr).toBe(0);
    expect(krisenBanner(basis)).toBeNull();
    expect(a.bank[0]?.stand).toBe('aktuell');
    expect(a.lauflende).toBe(false);
  });

  it('Konto tief im Minus: nach drei Monaten Stufe 2 oder mehr (je Monat höchstens eine Stufe), Banner mit Stufe, Optionskarten mit Folgen', () => {
    const s = monate(mitKonto(basis, -50_000_000), welt, 3);
    const a = krisenAnsicht(s, welt);
    expect(a.stufeNr).toBeGreaterThanOrEqual(2);
    expect(krisenBanner(s)?.stufeNr).toBe(a.stufeNr);
    expect(a.optionen.length).toBeGreaterThan(0);
    for (const o of optionsKarten(s, welt)) {
      expect(o.folgen.some((f) => f.label === 'Reichweite danach')).toBe(true);
    }
    expect(a.prioritaet).toHaveLength(6);
  });

  it('Texte enthalten keine Gedankenstriche und keine Mittelpunkte', () => {
    const s = monate(mitKonto(basis, -50_000_000), welt, 3);
    const a = krisenAnsicht(s, welt);
    const alle = JSON.stringify([a, lehren(s), zeitstrahl(s)]);
    expect(alle).not.toMatch(/[–—]| · /);
  });

  it('Bankschritte: genau einer ist aktuell', () => {
    const k = krisenZustand(monate(mitKonto(basis, -50_000_000), welt, 3));
    expect(bankSchritte(k).filter((x) => x.stand === 'aktuell')).toHaveLength(1);
  });

  it('Lehren: immer drei', () => {
    expect(lehren(basis)).toHaveLength(3);
  });
});
