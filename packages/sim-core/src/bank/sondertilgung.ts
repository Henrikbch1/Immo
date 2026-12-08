/**
 * Sondertilgung (02 §2.6, INV-05, INV-13, Z15 T3): jährliches Recht in Prozent des Ursprungsdarlehens (`bank.sondertilgung.rechtBp`),
 * das B05 am Darlehens-Stichtag erneuert. Darüber hinaus kostet eine Rückzahlung Vorfälligkeitsentschädigung, außer die
 * Zinsbindung ist abgelaufen oder das ordentliche Kündigungsrecht greift (nach `bank.kuendigung.jahre` mit Frist). Ein Betrag
 * über dem Recht, dessen Entschädigung null ist, wird abgelehnt (INV-13). Die Funktionen sind rein.
 */
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Darlehen } from './typen.ts';
import { type Vfe, vfe } from './vfe.ts';

/** Sondertilgungsrecht je Darlehensjahr in Cent. */
export function stRecht(d: Darlehen): Cents {
  const satz = d.stRechtBp ?? bp(pw('bank.sondertilgung.rechtBp'));
  return cents(roundHalfAwayFromZero((d.ursprungCent * satz) / 10_000));
}

/** Noch freies Recht im laufenden Darlehensjahr. */
export function stFrei(d: Darlehen): Cents {
  return cents(Math.max(0, stRecht(d) - (d.stGenutztCent ?? 0)));
}

/**
 * Ab diesem Monat kann das Darlehen ohne Entschädigung zurückgezahlt werden (Zinsbindungsende oder Kündigungsrecht samt Frist).
 * Das Kündigungsrecht zählt ab der letzten Zinsvereinbarung (Prolongation, Forward, Umschuldung), sonst ab der Auszahlung.
 */
export function kostenlosAb(d: Darlehen): MonthIndex {
  const kuendigung =
    (d.vereinbart ?? d.auszahlung ?? d.bindungEnde) +
    pw('bank.kuendigung.jahre') * 12 +
    pw('bank.kuendigung.fristMonate');
  return Math.min(d.bindungEnde, kuendigung) as MonthIndex;
}

export type SondertilgungErgebnis =
  | {
      ok: true;
      /** Teil innerhalb des Rechts oder nach Ablauf der Bindung: kostenfrei. */
      freiCent: Cents;
      /** Teil über dem Recht, mit Entschädigung. */
      ueberRechtCent: Cents;
      vfe: Vfe;
    }
  | { ok: false; code: 'UEBER_RECHT' | 'BETRAG_UNGUELTIG' | 'DARLEHEN_STATUS'; frei: Cents };

export function sondertilgungMoeglich(
  d: Darlehen,
  betrag: Cents,
  monat: MonthIndex,
  wiederanlageBp: Bp,
): SondertilgungErgebnis {
  const frei = stFrei(d);
  if (d.status !== 'AUSGEZAHLT') return { ok: false, code: 'DARLEHEN_STATUS', frei };
  if (!Number.isSafeInteger(betrag) || betrag <= 0 || betrag > d.restschuldCent)
    return { ok: false, code: 'BETRAG_UNGUELTIG', frei };
  if (monat >= kostenlosAb(d)) {
    return {
      ok: true,
      freiCent: betrag,
      ueberRechtCent: cents(0),
      vfe: vfe(d, cents(0), monat, wiederanlageBp),
    };
  }
  const freiTeil = cents(Math.min(betrag, frei));
  const ueber = cents(betrag - freiTeil);
  if (ueber === 0)
    return { ok: true, freiCent: freiTeil, ueberRechtCent: ueber, vfe: vfe(d, ueber, monat, wiederanlageBp) };
  const v = vfe(d, ueber, monat, wiederanlageBp);
  if (v.betragCent <= 0) return { ok: false, code: 'UEBER_RECHT', frei };
  return { ok: true, freiCent: freiTeil, ueberRechtCent: ueber, vfe: v };
}
