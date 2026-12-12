/**
 * Makro-Logik (02 §2.1, Phase P3): Startzustand und AR(1)-Schritt ohne Regime und Korrelation.
 * Nur `+ − × ÷` und `expDet` (ADR 0004); Zustand ganzzahlig, gerundet wird am Ende jedes Schritts.
 * Die Normalverteilung kommt aus 12 gleichverteilten Ziehungen (Irwin-Hall, Mittel 0, Varianz 1).
 */

import { expDet } from '../kern/detmath.ts';
import { type Bp, bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import { cholesky, korrelationsMatrix, korrelierteInnovationen } from './innovationen.ts';
import type { MakroParameter } from './parameter.ts';
import { naechstesRegime } from './regime.ts';
import { wendeOverridesAn } from './schocks.ts';
import type { MakroZustand, Regime } from './typen.ts';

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
    regime: 'NORMAL',
    regimeDauer: 0,
  };
}

function ar1(x: Bp, kappaBp: number, muBp: number, sigmaBp: number, eps: number): Bp {
  return bp(roundHalfAwayFromZero(x + ((muBp - x) * kappaBp) / BP + sigmaBp * eps));
}

/** Abweichungen und Streuung des Regimes gegenüber dem Basismodell (bp je Monat, Streuungsfaktor in bp). */
function regimeWerte(r: Regime, p: MakroParameter) {
  const q = p.regime;
  switch (r) {
    case 'NORMAL':
      return { zins: 0, vpi: 0, preis: 0, miete: 0, sigma: BP };
    case 'BOOM':
      return {
        zins: q.bauzinsBoomBp,
        vpi: q.vpiBoomBp,
        preis: q.preisBoomBp,
        miete: 0,
        sigma: q.sigmaBoomBp,
      };
    case 'STRESS':
      return {
        zins: q.spreadStressBp,
        vpi: q.vpiStressBp,
        preis: q.preisStressBp,
        miete: q.mieteStressBp,
        sigma: q.sigmaStressBp,
      };
  }
}

/**
 * Ein Monat (02 §2.1, Phase P5): Regimewechsel aus der Matrix (Wurf 0), dann Zins und Inflation als regimeabhängiges
 * AR(1) mit korrelierten Innovationen (ε = L·z, Würfe 1 bis 48), Preis- und Mietindex wachsen log-normal; der Preis
 * folgt zusätzlich der Zinsänderung (`macro.preis.beta_zins`). Overrides wirken nach dem Modellschritt je Variable
 * (Szenario hat Vorrang), der Preis sieht die Zinsänderung samt Override. Das VPI-Niveau wächst mit einem Zwölftel der
 * Jahresrate des Vormonats (Vereinfachung ohne Zinseszins im Jahr). `monat` ist der neue Monat; ohne ihn wirken keine Overrides.
 */
export function makroSchritt(
  z: MakroZustand,
  p: MakroParameter,
  wurf: Zufall,
  monat?: MonthIndex,
): MakroZustand {
  const alt: Regime = z.regime ?? 'NORMAL';
  const regime = naechstesRegime(alt, wurf.zahl(0), p.regime);
  const regimeDauer = regime === alt ? (z.regimeDauer ?? 0) + 1 : 0;
  const rw = regimeWerte(regime, p);
  const eps = korrelierteInnovationen(
    [
      normal(wurf, 1),
      normal(wurf, 1 + ZIEHUNGEN),
      normal(wurf, 1 + 2 * ZIEHUNGEN),
      normal(wurf, 1 + 3 * ZIEHUNGEN),
    ],
    cholesky(korrelationsMatrix(p.regime.corr)),
  );
  const sig = (sigmaBp: number) => (sigmaBp * rw.sigma) / BP;
  let ov = z.overrides ?? [];
  const wende = (v: Parameters<typeof wendeOverridesAn>[1], x: number): number => {
    if (monat === undefined || ov.length === 0) return x;
    const r = wendeOverridesAn(ov, v, x, monat);
    ov = r.overrides;
    return r.wert;
  };
  const zinsModell = ar1(
    z.bauzins10Bp,
    p.bauzins.kappaBp,
    p.bauzins.muBp + rw.zins,
    sig(p.bauzins.sigmaBp),
    eps[0] as number,
  );
  const zins = bp(roundHalfAwayFromZero(wende('bauzins10', zinsModell)));
  const vpiModell = ar1(
    z.vpiJahresrateBp,
    p.vpi.kappaBp,
    p.vpi.muBp + rw.vpi,
    sig(p.vpi.sigmaBp),
    eps[1] as number,
  );
  const vpiRate = bp(roundHalfAwayFromZero(wende('vpiRate', vpiModell)));
  const dZins = zins - z.bauzins10Bp;
  const zinsWirkung = (-p.regime.betaZinsBp * dZins) / 100;
  const wachstum = (mu: number, sigma: number, e: number) => expDet((mu + sigma * e) / BP);
  const preisModell = roundHalfAwayFromZero(
    z.preisIdxNat * wachstum(p.preis.muBp + rw.preis + zinsWirkung, sig(p.preis.sigmaBp), eps[2] as number),
  );
  const mietModell = roundHalfAwayFromZero(
    z.mietIdxNat * wachstum(p.miete.muBp + rw.miete, sig(p.miete.sigmaBp), eps[3] as number),
  );
  const preisIdx = roundHalfAwayFromZero(wende('preisIdx', preisModell));
  const mietIdx = roundHalfAwayFromZero(wende('mietIdx', mietModell));
  return {
    bauzins10Bp: zins,
    vpiJahresrateBp: vpiRate,
    preisIdxNat: preisIdx,
    mietIdxNat: mietIdx,
    vpiIdx: roundHalfAwayFromZero(
      ((z.vpiIdx ?? p.start.vpiIdx) * (BP * MONATE + z.vpiJahresrateBp)) / (BP * MONATE),
    ),
    regime,
    regimeDauer,
    ...(ov.length > 0 ? { overrides: ov } : {}),
  };
}

/**
 * Makrozustand zu Beginn von `bis`, wenn das Spiel in `von` mit dem Startzustand begann: dieselben Schritte wie
 * die Engine (Strom `MACRO`, Schlüssel Monat). Für die Migration alter Stände; der Pfad hängt nur vom Seed ab.
 */
export function makroBis(seed: string, von: MonthIndex, bis: MonthIndex, p: MakroParameter): MakroZustand {
  let z = makroStart(p);
  for (let m = von + 1; m <= bis; m++) z = makroSchritt(z, p, strom(seed, 'MACRO', m), m as MonthIndex);
  return z;
}
