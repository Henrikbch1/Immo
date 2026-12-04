/**
 * Höchstpreis (03 S-18): der höchste ganze Eurobetrag als Kaufpreis, bei dem der monatliche Überschuss nach
 * Finanzierung (Kaskade `nachFinanzierung`) mindestens das Ziel erreicht. Ganzzahlige Bisektion über volle Euro,
 * ohne Zufall und ohne Gleitkomma-Iteration; Eigenkapital und Zins bleiben fest, das Darlehen wächst mit dem Preis.
 */
import { type Cents, cents } from '../kern/geld.ts';
import { type KalkulationsEingabe, kalkuliere } from './kalkulation.ts';

const EURO = 100;
/** Obergrenze der Suche in Euro (kein Fachwert, nur Suchgrenze). */
const SUCHE_BIS_EURO = 100_000_000;

/** Monatlicher Überschuss nach Finanzierung in Cent bei diesem Kaufpreis. */
export function cfMonatBeiPreis(e: KalkulationsEingabe, kaufpreisCent: Cents): Cents {
  const k = kalkuliere({ ...e, kaufpreis: kaufpreisCent }).kaskade.nachFinanzierung;
  return cents(k.zeitbezug === 'JAHR' ? Math.round(k.wert / 12) : k.wert);
}

/** Höchstpreis in Cent (volle Euro); 0, wenn schon 1 € Kaufpreis das Ziel verfehlt. */
export function hoechstpreis(e: KalkulationsEingabe, zielCfMonatCent: Cents): Cents {
  const gut = (euro: number) => cfMonatBeiPreis(e, cents(euro * EURO)) >= zielCfMonatCent;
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
