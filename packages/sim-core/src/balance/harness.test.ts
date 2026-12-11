import { describe, expect, it } from 'vitest';
import { erzeugeSimApi, type SimSicht } from '../api/simApi.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bucheSofort } from '../buch/konto.ts';
import { BAENDER, pruefeBaender } from './baender.ts';
import { aggregiere, harnessWelt, lauf, quantile, seedHex } from './harness.ts';
import { erzeugeBot, STRATEGIEN } from './strategien.ts';

const welt = harnessWelt();

describe('Harness mit Strategie-Bots (02 §4.1, Z16)', () => {
  it('gleiche Seeds ergeben gleiche Aggregate', () => {
    const a = aggregiere('buy-hold-etw', 3, 3, welt);
    const b = aggregiere('buy-hold-etw', 3, 3, welt);
    expect(a).toEqual(b);
    expect(a.seeds).toBe(3);
  });

  it('andere Seeds ergeben andere Läufe', () => {
    expect(lauf(1, 'flip', 3, welt).pruefsumme).not.toBe(lauf(2, 'flip', 3, welt).pruefsumme);
  });

  it('Quantile P10/P50/P90', () => {
    expect(quantile([5, 1, 3, 2, 4, 6, 7, 8, 9, 10])).toEqual({ p10: 2, p50: 6, p90: 10 });
    expect(quantile([])).toEqual({ p10: 0, p50: 0, p90: 0 });
  });

  it('Bots sehen die Wahrheit nicht: die Sicht enthält weder wahr noch verkaeufer noch latent (INV-09)', () => {
    const s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: seedHex(3), welt }), {
      art: 'START',
      betragCent: 100_000_00,
    });
    const api = erzeugeSimApi(s, welt);
    const bot = erzeugeBot('flip');
    for (let i = 0; i < 40; i++) {
      bot(api);
      api.weiter();
    }
    const text = JSON.stringify(api.sicht());
    for (const verboten of ['"wahr"', '"verkaeufer"', '"latent"', 'aufschlagBp', 'mikrolageBp']) {
      expect(text).not.toContain(verboten);
    }
    const sicht: SimSicht = api.sicht();
    const angebot = sicht.angebote[0];
    if (angebot) {
      // @ts-expect-error `wahr` gibt es im Sicht-Typ nicht
      void angebot.wahr;
    }
    expect(Object.keys(api).sort()).toEqual([
      'invarianten',
      'nettoCent',
      'pruefsumme',
      'sicht',
      'tue',
      'weiter',
    ]);
  });

  it('Flip: der Mehrwert gegenüber Nichtstun liegt im Median unter null, Invarianten halten, Ids werden nicht wiederverwendet', () => {
    const a = aggregiere('flip', 4, 6, welt);
    expect(a.mehrwertBp.p50).toBeLessThanOrEqual(0);
    expect(a.invariantenVerletzt).toBe(0);
    expect(a.verkaeufe.p90).toBeGreaterThan(0);
    for (const p of pruefeBaender(a)) expect(p.ok, p.text).toBe(true);
  });

  it('jede Strategie läuft und verletzt keine Invariante', () => {
    for (const st of STRATEGIEN) {
      const l = lauf(5, st, 5, welt);
      expect(l.invariantenVerletzt, st).toBe(0);
    }
  });

  it('Bandprüfung: Verletzung wird erkannt, Band ohne Strategie bleibt außen vor', () => {
    const basis = aggregiere('flip', 1, 1, welt);
    const schlecht = { ...basis, mehrwertBp: { p10: 0, p50: 100, p90: 900 } };
    const r = pruefeBaender(schlecht, BAENDER);
    expect(r.filter((x) => !x.ok).map((x) => x.band.id)).toEqual(['R-01 Median', 'R-01 P90']);
    expect(pruefeBaender({ ...basis, strategie: 'nichtstun' }).length).toBe(0);
  });
});
