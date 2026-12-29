/**
 * Höchstpreis (03 S-18): der höchste ganze Eurobetrag als Kaufpreis, bei dem der monatliche Überschuss nach
 * Finanzierung (Kaskade `nachFinanzierung`) mindestens das Ziel erreicht. Ganzzahlige Bisektion über volle Euro,
 * ohne Zufall und ohne Gleitkomma-Iteration; Eigenkapital und Zins bleiben fest, das Darlehen wächst mit dem Preis.
 * Mit `RUECKLAGEN` zählt der Überschuss nach Instandhaltung und Mietausfall, wie ihn Marktliste und Vergleich zeigen.
 */
import { type Cents, cents } from '../kern/geld.ts';
import { type KalkulationsEingabe, kalkuliere } from './kalkulation.ts';

const EURO = 100;
/** Obergrenze der Suche in Euro (kein Fachwert, nur Suchgrenze). */
const SUCHE_BIS_EURO = 100_000_000;

export type UeberschussNach = 'FINANZIERUNG' | 'RUECKLAGEN';

/** Monatlicher Überschuss in Cent bei diesem Kaufpreis, nach Finanzierung oder zusätzlich nach Rücklagen. */
export function cfMonatBeiPreis(
  e: KalkulationsEingabe,
  kaufpreisCent: Cents,
  nach: UeberschussNach = 'FINANZIERUNG',
): Cents {
  const { nachFinanzierung, liquiditaetNachRuecklagen } = kalkuliere({
    ...e,
    kaufpreis: kaufpreisCent,
  }).kaskade;
  const k = nach === 'RUECKLAGEN' ? liquiditaetNachRuecklagen : nachFinanzierung;
  return cents(k.zeitbezug === 'JAHR' ? Math.round(k.wert / 12) : k.wert);
}

/** Höchstpreis in Cent (volle Euro); 0, wenn schon 1 € Kaufpreis das Ziel verfehlt. */
export function hoechstpreis(
  e: KalkulationsEingabe,
  zielCfMonatCent: Cents,
  nach: UeberschussNach = 'FINANZIERUNG',
): Cents {
  const gut = (euro: number) => cfMonatBeiPreis(e, cents(euro * EURO), nach) >= zielCfMonatCent;
  if (!gut(1)) return cents(0);
  let lo = 1;
  let hi = SUCHE_BIS_EURO;
  if (gut(hi)) return cents(hi * EURO);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (gut(mid)) lo = mid;
    else hi = mid;
  }
  return cents(lo * EURO);
}
