/**
 * Makro-Logik (02 §2.1, Phase P3): Startzustand und AR(1)-Schritt ohne Regime und Korrelation.
 * Nur `+ − × ÷` und `expDet` (ADR 0004); Zustand ganzzahlig, gerundet wird am Ende jedes Schritts.
 * Die Normalverteilung kommt aus 12 gleichverteilten Ziehungen (Irwin-Hall, Mittel 0, Varianz 1).
 */

import { expDet } from '../kern/detmath.ts';
import { type Bp, bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import type { MakroParameter } from './parameter.ts';
import type { MakroZustand } from './typen.ts';

const BP = 10_000;
const ZIEHUNGEN = 12;
const MONATE = 12;

/** Näherung von N(0,1): Summe von 12 Gleichverteilten minus 6; Ziehungen `ab` bis `ab + 11` des Stroms. */
function normal(wurf: Zufall, ab: number): number {
  let s = 0;
  for (let i = 0; i < ZIEHUNGEN; i++) s += wurf.zahl(ab + i);
  return s - ZIEHUNGEN / 2;
}

export function makroStart(p: MakroParameter): MakroZustand {
  return {
    bauzins10Bp: bp(p.start.bauzins10Bp),
    vpiJahresrateBp: bp(p.start.vpiJahresrateBp),
    preisIdxNat: p.start.preisIdxNat,
    mietIdxNat: p.start.mietIdxNat,
    vpiIdx: p.start.vpiIdx,
  };
}

function ar1(x: Bp, kappaBp: number, muBp: number, sigmaBp: number, eps: number): Bp {
  return bp(roundHalfAwayFromZero(x + ((muBp - x) * kappaBp) / BP + sigmaBp * eps));
}

/**
 * Ein Monat: Zins und Inflation als AR(1), Preis- und Mietindex wachsen mit log-normaler Rate. Das VPI-Niveau wächst
 * mit einem Zwölftel der Jahresrate des Vormonats (Vereinfachung ohne Zinseszins im Jahr).
 */
export function makroSchritt(z: MakroZustand, p: MakroParameter, wurf: Zufall): MakroZustand {
  const e1 = normal(wurf, 0);
  const e2 = normal(wurf, ZIEHUNGEN);
  const e3 = normal(wurf, 2 * ZIEHUNGEN);
  const e4 = normal(wurf, 3 * ZIEHUNGEN);
  const wachstum = (mu: number, sigma: number, eps: number) => expDet((mu + sigma * eps) / BP);
  return {
    bauzins10Bp: ar1(z.bauzins10Bp, p.bauzins.kappaBp, p.bauzins.muBp, p.bauzins.sigmaBp, e1),
    vpiJahresrateBp: ar1(z.vpiJahresrateBp, p.vpi.kappaBp, p.vpi.muBp, p.vpi.sigmaBp, e2),
    preisIdxNat: roundHalfAwayFromZero(z.preisIdxNat * wachstum(p.preis.muBp, p.preis.sigmaBp, e3)),
    mietIdxNat: roundHalfAwayFromZero(z.mietIdxNat * wachstum(p.miete.muBp, p.miete.sigmaBp, e4)),
    vpiIdx: roundHalfAwayFromZero(
      ((z.vpiIdx ?? p.start.vpiIdx) * (BP * MONATE + z.vpiJahresrateBp)) / (BP * MONATE),
    ),
  };
}

/**
 * Makrozustand zu Beginn von `bis`, wenn das Spiel in `von` mit dem Startzustand begann: dieselben Schritte wie
 * die Engine (Strom `MACRO`, Schlüssel Monat). Für die Migration alter Stände; der Pfad hängt nur vom Seed ab.
 */
export function makroBis(seed: string, von: MonthIndex, bis: MonthIndex, p: MakroParameter): MakroZustand {
  let z = makroStart(p);
  for (let m = von + 1; m <= bis; m++) z = makroSchritt(z, p, strom(seed, 'MACRO', m));
  return z;
}
