/**
 * Overrides und Schock-Katalog (02 §2.1): Zinsschock, Preiskorrektur, Inflationsschub als Daten, nicht als Code.
 * Overrides wirken nach dem Modellschritt und klingen nach der Dauer mit `abklingBp` je Monat ab.
 */
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { RegimeParameter } from './parameter.ts';
import type { MakroOverride, MakroVar } from './typen.ts';

const BP = 10_000;

export type SchockTyp = 'ZINSSCHOCK' | 'PREISKORREKTUR' | 'INFLATIONSSCHUB';

/** Schock als Override-Liste. `staerke` überschreibt die Stärke aus dem Katalog (bp bzw. Indexpunkte). */
export function schockOverrides(
  typ: SchockTyp,
  ab: MonthIndex,
  p: RegimeParameter['schock'],
  staerke?: number,
): MakroOverride[] {
  switch (typ) {
    case 'ZINSSCHOCK':
      return [
        {
          var: 'bauzins10',
          op: 'ADD',
          wert: staerke ?? p.zinsBp,
          ab,
          dauer: p.dauer.zins,
          abklingBp: p.abklingBp.zins,
        },
      ];
    case 'PREISKORREKTUR':
      return [
        {
          var: 'preisIdx',
          op: 'ADD',
          wert: staerke ?? p.preisBp,
          ab,
          dauer: p.dauer.preis,
          abklingBp: p.abklingBp.preis,
        },
      ];
    case 'INFLATIONSSCHUB':
      return [
        {
          var: 'vpiRate',
          op: 'ADD',
          wert: staerke ?? p.inflationBp,
          ab,
          dauer: p.dauer.inflation,
          abklingBp: p.abklingBp.inflation,
        },
      ];
  }
}

/**
 * Wendet alle Overrides einer Variable für `monat` an und liefert den neuen Wert samt fortgeschriebener Wirkung.
 * ADD: `wert / dauer` je Monat in der Dauer (der letzte Monat trägt den Rest); danach nimmt der Kern `abklingBp` der
 * bisherigen Wirkung je Monat zurück. SET: Wert in der Dauer. MUL: Unterschied als Einmalwirkung im ersten Monat.
 */
export function wendeOverridesAn(
  overrides: readonly MakroOverride[],
  v: MakroVar,
  wert: number,
  monat: MonthIndex,
): { wert: number; overrides: MakroOverride[] } {
  let x = wert;
  const neu = overrides.map((o) => {
    if (o.var !== v) return o;
    const ende = o.ab + o.dauer;
    const wirkung = o.wirkung ?? 0;
    if (o.op === 'SET') {
      if (monat >= o.ab && monat < ende) x = o.wert;
      return o;
    }
    let inkrement = 0;
    if (monat >= o.ab && monat < ende) {
      if (o.op === 'ADD') {
        const gesamt = o.wert;
        const bisher = Math.trunc((gesamt * (monat - o.ab)) / o.dauer);
        const danach = Math.trunc((gesamt * (monat - o.ab + 1)) / o.dauer);
        inkrement = danach - bisher;
      } else if (monat === o.ab) {
        inkrement = roundHalfAwayFromZero((x * (o.wert - BP)) / BP);
      }
    } else if (monat >= ende && wirkung !== 0 && o.abklingBp > 0) {
      inkrement = -roundHalfAwayFromZero((wirkung * o.abklingBp) / BP);
    }
    if (inkrement === 0) return o;
    x += inkrement;
    return { ...o, wirkung: wirkung + inkrement };
  });
  return { wert: x, overrides: neu };
}
