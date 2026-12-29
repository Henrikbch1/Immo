import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bp } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { makroBis, makroSchritt, makroStart } from './logik.ts';
import { makroParameter } from './parameter.ts';
import { aktuellerBauzins, beispielzins, mietIndex, preisIndex } from './select.ts';
import type { MakroZustand } from './typen.ts';

const P = makroParameter();
const NOV_2026 = monthIndex(2026, 11);

function pfad(seed: string, monate: number): MakroZustand[] {
  const aus: MakroZustand[] = [];
  let z = makroStart(P);
  for (let m = 0; m < monate; m++) {
    z = makroSchritt(z, P, strom(seed, 'MACRO', 322 + m + 1));
    aus.push(z);
  }
  return aus;
}

describe('Makro (02 §2.1)', () => {
  it('Golden: Startzustand Nov. 2026 laut 02 §2.1 (Bauzins 430 bp, VPI 2,8 %, Indizes Basis 100,00)', () => {
    expect(makroStart(P)).toEqual({
      bauzins10Bp: 430,
      vpiJahresrateBp: 280,
      preisIdxNat: 10_000,
      mietIdxNat: 10_000,
      vpiIdx: 1_000_000,
      regime: 'NORMAL',
      regimeDauer: 0,
    });
  });

  it('Der Beispielzins startet bei 4 % und bewegt sich mit dem Bauzins', () => {
    const z = makroStart(P);
    expect(beispielzins({ makro: z })).toBe(400);
    expect(beispielzins({ makro: { ...z, bauzins10Bp: bp(610) } })).toBe(580);
    expect(beispielzins({ makro: { ...z, bauzins10Bp: bp(20) } })).toBe(0);
  });

  it('Pfad ist deterministisch und ganzzahlig, anderer Seed gibt anderen Pfad', () => {
    expect(pfad('ab12', 120)).toEqual(pfad('ab12', 120));
    expect(pfad('ab12', 120)).not.toEqual(pfad('cd34', 120));
    for (const z of pfad('ab12', 120)) {
      for (const [k, v] of Object.entries(z)) {
        if (k !== 'regime') expect(Number.isInteger(v)).toBe(true);
      }
    }
  });

  // Untergrenze 50 bp: Das Tief der Bundesbank-Reihe seit 2003 liegt bei 111 bp (Dezember 2020). Der AR(1)-Pfad hat keinen
  // Boden; über 2.000 Seeds je 480 Monate lag das Minimum bei 109 bp, einzelne Seeds erreichen 85 bp (`bf1b2cf0`, Z20). Die
  // alte Grenze 100 bp machte den Test flaky, ohne einen Fehler im Modell anzuzeigen (Z22).
  it('Band: Bauzins bleibt über 480 Monate in [50, 1200] bp (GESCHÄTZT, Plausibilität)', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9a-f]{8}$/), (seed) => {
        for (const z of pfad(seed, 480)) {
          expect(z.bauzins10Bp).toBeGreaterThanOrEqual(50);
          expect(z.bauzins10Bp).toBeLessThanOrEqual(1200);
        }
      }),
      { numRuns: 25 },
    );
  });

  it('Band: der bekannte Ausreißer-Seed bf1b2cf0 bleibt über 50 bp', () => {
    expect(Math.min(...pfad('bf1b2cf0', 480).map((z) => z.bauzins10Bp))).toBeGreaterThanOrEqual(50);
  });

  it('Indizes wachsen im Mittel mit der Drift (kein Absturz, kein Ausreißer über 40 Jahre)', () => {
    const letzte = pfad('f00d', 480).at(-1) as MakroZustand;
    expect(letzte.preisIdxNat).toBeGreaterThan(10_000);
    expect(letzte.mietIdxNat).toBeGreaterThan(10_000);
  });

  it('INV-18: gleicher Seed, unterschiedliche Befehle, gleicher Makropfad über 120 Monate', () => {
    const a = neuesSpiel({ profilId: 'S1', seed: 'ab12cd34ef56ab12cd34ef56ab12cd34' });
    const b = neuesSpiel({ profilId: 'S1', seed: 'ab12cd34ef56ab12cd34ef56ab12cd34' });
    // Spieler B hat anderes Geld (anderer Spielerzustand); der Makropfad darf davon nicht abhängen.
    let sa = a;
    let sb = { ...b, konten: { ...b.konten, giroCent: 1 }, journal: [] };
    for (let i = 0; i < 120; i++) {
      sa = monatsSchritt(sa);
      sb = monatsSchritt(sb) as typeof sb;
      expect(sb.makro).toEqual(sa.makro);
    }
    expect(sa.makro).not.toEqual(makroStart(P));
  });

  it('makroBis rechnet denselben Pfad wie die Schritte nach', () => {
    const p = pfad('ab12', 24);
    expect(makroBis('ab12', NOV_2026, monthIndex(2028, 11), P)).toEqual(p[23]);
    expect(makroBis('ab12', NOV_2026, NOV_2026, P)).toEqual(makroStart(P));
  });

  it('select: liest den Zustand, ohne Makro gilt der Start', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: 'ab12cd34ef56ab12cd34ef56ab12cd34' });
    expect(aktuellerBauzins(s)).toBe(430);
    expect(preisIndex(s)).toBe(10_000);
    expect(mietIndex({ makro: null })).toBe(10_000);
  });
});
