/**
 * Zahlungswurf je Vertrag und Monat (02 §2.8, A02, Strom `PAYMENT`, Schlüssel mvId, Monat). Die Wahrscheinlichkeit
 * einer Störung hängt an der verdeckten Zahlungsneigung, die Höhe einer Teilzahlung an der Zahlungsfähigkeit
 * (Ursache `UNFAEHIG` oder `UNWILLIG` bleibt ab Z9 verdeckt). Der Anker `lease.zahlung.anker` ist die Reserve, an der
 * sich der Langzeitwert orientiert (kein Mahnwesen vor Z9: der Rückstand sammelt sich).
 */
import { anteil, bp, type Cents, cents } from '../kern/geld.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { BewerberLatent, Mietvertrag } from './typen.ts';

const EINS = 10_000;

export interface Zahlungswurf {
  art: 'VOLL' | 'TEIL' | 'NULL';
  /** Gezahlter Betrag (Kaltmiete plus Vorauszahlung) in diesem Monat. */
  betragCent: Cents;
}

/** Monatliches Soll des Vertrags: Kaltmiete plus Betriebskostenvorauszahlung. */
export function sollCent(mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent'>): Cents {
  return cents(mv.kaltmieteCent + mv.bkVorauszahlungCent);
}

/** Wahrscheinlichkeit einer nicht vollen Zahlung in Basispunkten. */
export function stoerungBp(latent: Pick<BewerberLatent, 'zahlungsneigungBp'>): number {
  return Math.floor(((EINS - latent.zahlungsneigungBp) * pw('lease.zahlung.verzugsfaktor')) / EINS);
}

export function zahlungswurf(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent'>,
  latent: BewerberLatent,
  wurf: Zufall,
): Zahlungswurf {
  const soll = sollCent(mv);
  if (wurf.zahl(0) * EINS >= stoerungBp(latent)) return { art: 'VOLL', betragCent: soll };
  if (wurf.zahl(1) * EINS < pw('lease.zahlung.nullAnteil')) return { art: 'NULL', betragCent: cents(0) };
  return { art: 'TEIL', betragCent: anteil(soll, bp(latent.zahlungsfaehigkeitBp)) };
}

/** Aufteilung der gezahlten Summe auf Kaltmiete und Vorauszahlung (anteilig zum Soll). */
export function zahlungAufteilen(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent'>,
  betragCent: Cents,
): { kaltCent: Cents; bkCent: Cents } {
  const soll = sollCent(mv);
  if (soll === 0) return { kaltCent: cents(0), bkCent: cents(0) };
  const kalt = cents(Math.round((betragCent * mv.kaltmieteCent) / soll));
  return { kaltCent: kalt, bkCent: cents(betragCent - kalt) };
}
