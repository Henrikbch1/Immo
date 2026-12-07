/**
 * Schadenwürfe und Regulierung (02 §2.12, A04, Strom `INSURANCE`). Sturm, Brand, Starkregen, Haftpflicht und Gewässer
 * würfelt der Strom je `(Monat, Objekt, Gefahr)`; Dach und Leitungen lösen den Schaden aus dem Bauteilausfall aus
 * (Sturm/Hagel bzw. Leitungswasser). Die Reparatur zahlst du sofort; die Leistung des Versicherers kommt nach der
 * Bearbeitungsdauer über das Hauptbuch (`VERSICHERUNG_LEISTUNG`).
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Gefahr, Schadenfall } from './typen.ts';

const EINS = 10_000;

/** Gefahren mit eigener Häufigkeit (Leitungswasser entsteht aus dem Ausfall der Leitungen, Mietausfall aus dem Mieter). */
export const WUERFEL_GEFAHREN = ['STURM_HAGEL', 'BRAND', 'STARKREGEN', 'HAFTPFLICHT', 'GEWAESSER'] as const;
export type WuerfelGefahr = (typeof WUERFEL_GEFAHREN)[number];

export function schadenId(monat: MonthIndex, objektId: string, gefahr: Gefahr, nr = 1): string {
  return `S-${monat}-${objektId}-${gefahr}${nr > 1 ? `-${nr}` : ''}`;
}

/** Schadenhöhe: Mittelwert mit Streuung (deterministisch aus dem Strom). */
export function schadenHoehe(gefahr: Gefahr, z: Zufall): Cents {
  const streu = pw('insurance.schaden.streuung');
  const faktor = EINS + z.ganz(-streu, streu, 1);
  return cents(roundHalfAwayFromZero((pw(`insurance.schaden.${gefahr}`) * faktor) / EINS));
}

export function neuerSchaden(
  gefahr: Gefahr,
  objektId: string,
  monat: MonthIndex,
  z: Zufall,
  bauteil?: Schadenfall['bauteil'],
  /** Skala gegenüber einer Wohnung (bp, 10 000 = eine Wohnung; MFH: Einheiten mal `insurance.mfh.skala`). */
  skalaBp = 10_000,
): Schadenfall {
  return {
    id: schadenId(monat, objektId, gefahr),
    gefahr,
    objektId,
    betragCent: cents(roundHalfAwayFromZero((schadenHoehe(gefahr, z) * skalaBp) / 10_000)),
    monat,
    status: 'ENTSTANDEN',
    meldefristMonat: plusMonate(monat, pw('insurance.meldefrist.monate')),
    ...(bauteil ? { bauteil } : {}),
  };
}

/** Bearbeitungsdauer der Regulierung in Monaten (Strom `INSURANCE`, Schlüssel Schaden). */
export function bearbeitungsdauer(z: Zufall): number {
  return z.ganz(pw('insurance.bearbeitung.min'), pw('insurance.bearbeitung.max'), 2);
}
