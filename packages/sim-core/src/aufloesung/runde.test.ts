import { describe, expect, it } from 'vitest';
import { MPB_GILT, weltMit } from '../testhelfer/bestand.ts';
import { type ExposeBlatt, type ExposeRunde, exposeRunde, rundenErgebnis } from './runde.ts';

const WELT = weltMit(MPB_GILT);
/** Die Runden selbst prüft `seiten/uebung/ExposeUebung.test.tsx` mit allen Städten der App. */
const SEEDS = ['00'.repeat(16), '01'.repeat(16)] as const;

describe('Zehn Exposés (Z26 T4)', () => {
  it('gleicher Seed, gleiche Runde; anderer Seed, andere Runde', () => {
    const [a, b] = SEEDS;
    expect(exposeRunde(a, WELT)).toEqual(exposeRunde(a, WELT));
    expect(exposeRunde(a, WELT)).not.toEqual(exposeRunde(b, WELT));
  });

  // Vier lohnen sich nicht und sind billig je m², vier lohnen sich und sind teuer je m², zwei liegen in der Mitte.
  const b = (lohnt: boolean, jeM2Cent: number) => ({ lohnt, jeM2Cent }) as ExposeBlatt;
  const runde = {
    blaetter: [
      ...[100, 110, 120, 130].map((x) => b(false, x)),
      ...[300, 310, 320, 330].map((x) => b(true, x)),
      b(true, 200),
      b(false, 210),
    ],
  } as unknown as ExposeRunde;
  const richtig = runde.blaetter.map((x) => x.lohnt);
  const mit = (...falsch: number[]) =>
    rundenErgebnis(
      runde,
      richtig.map((x, i) => (falsch.includes(i) ? !x : x)),
    );

  it('nennt das Muster nur, wenn es die Fehler trägt', () => {
    expect(mit()).toEqual({ richtig: 10, umsonst: 0, verpasst: 0, muster: 'ALLES_RICHTIG' });
    expect(mit(0)).toEqual({ richtig: 9, umsonst: 1, verpasst: 0, muster: 'KEINS' });
    expect(mit(0, 1)).toMatchObject({ umsonst: 2, muster: 'BILLIG_JE_M2' });
    expect(mit(4, 5, 6)).toMatchObject({ verpasst: 3, muster: 'TEUER_JE_M2' });
    expect(mit(0, 1, 4, 5, 6)).toMatchObject({ richtig: 5, muster: 'TEUER_JE_M2' });
    expect(mit(0, 4)).toMatchObject({ muster: 'KEINS' });
    expect(mit(8, 4)).toMatchObject({ verpasst: 2, muster: 'ZU_STRENG' });
  });
});
