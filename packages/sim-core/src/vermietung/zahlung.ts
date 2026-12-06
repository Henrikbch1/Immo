/**
 * Zahlungswurf je Vertrag und Monat (02 §2.8, A02, Strom `PAYMENT`, Schlüssel mvId, Monat). Die Wahrscheinlichkeit
 * einer Störung hängt an der verdeckten Zahlungsneigung, die Höhe einer Teilzahlung an der Zahlungsfähigkeit
 * (Ursache `UNFAEHIG` oder `UNWILLIG` bleibt ab Z9 verdeckt). Der Anker `lease.zahlung.anker` ist die Reserve, an der
 * sich der Langzeitwert orientiert (kein Mahnwesen vor Z9: der Rückstand sammelt sich).
 */
import { anteil, bp, type Cents, cents } from '../kern/geld.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { AusfallUrsache, BewerberLatent, Mietvertrag } from './typen.ts';

const EINS = 10_000;

export interface Zahlungswurf {
  art: 'VOLL' | 'TEIL' | 'NULL';
  /** Gezahlter Betrag (Kaltmiete plus Vorauszahlung) in diesem Monat. */
  betragCent: Cents;
}

/** Kaltmiete nach Minderung (Mangel, `minderungBp`); ohne Minderung die Vertragsmiete. */
export function kaltSollCent(mv: Pick<Mietvertrag, 'kaltmieteCent' | 'minderungBp'>): Cents {
  return mv.minderungBp
    ? cents(mv.kaltmieteCent - anteil(mv.kaltmieteCent, bp(mv.minderungBp)))
    : mv.kaltmieteCent;
}

/** Monatliches Soll des Vertrags: Kaltmiete (nach Minderung) plus Betriebskostenvorauszahlung. */
export function sollCent(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent' | 'minderungBp'>,
): Cents {
  return cents(kaltSollCent(mv) + mv.bkVorauszahlungCent);
}

/** Verdeckte Ursache eines Ausfalls aus der Zahlungsfähigkeit (INV-09: nur der Kern liest sie). */
export function ursacheAusfall(latent: Pick<BewerberLatent, 'zahlungsfaehigkeitBp'>): AusfallUrsache {
  return latent.zahlungsfaehigkeitBp < pw('lease.eskalation.faehigkeitSchwelle') ? 'UNFAEHIG' : 'UNWILLIG';
}

/** Ratenplan der Stundung: Rückstand geteilt durch die Rückzahlungsmonate, aufgerundet auf volle Cent. */
export function stundungsPlan(rueckstandCent: Cents, monate: number): { zusatzrateCent: Cents } {
  if (!Number.isInteger(monate) || monate < 1) throw new RangeError(`Rückzahlungsmonate ungültig: ${monate}`);
  return { zusatzrateCent: cents(Math.ceil(rueckstandCent / monate)) };
}

/** Wahrscheinlichkeit einer nicht vollen Zahlung in Basispunkten; `unterStundung` wirkt nur bei Unvermögen. */
export function stoerungBp(
  latent: Pick<BewerberLatent, 'zahlungsneigungBp'> & Partial<Pick<BewerberLatent, 'zahlungsfaehigkeitBp'>>,
  unterStundung = false,
): number {
  const basis = Math.floor(((EINS - latent.zahlungsneigungBp) * pw('lease.zahlung.verzugsfaktor')) / EINS);
  if (!unterStundung || latent.zahlungsfaehigkeitBp === undefined) return basis;
  if (ursacheAusfall({ zahlungsfaehigkeitBp: latent.zahlungsfaehigkeitBp }) !== 'UNFAEHIG') return basis;
  return Math.floor((basis * pw('lease.stundung.faktorBp')) / EINS);
}

/**
 * Zahlungswurf eines Monats. `zusatzCent` ist die Rate eines Stundungsplans, die zum Soll hinzukommt;
 * `unterStundung` senkt die Störungswahrscheinlichkeit bei Unvermögen.
 */
export function zahlungswurf(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent' | 'minderungBp'>,
  latent: BewerberLatent,
  wurf: Zufall,
  optionen: { zusatzCent?: Cents; unterStundung?: boolean } = {},
): Zahlungswurf {
  const soll = cents(sollCent(mv) + (optionen.zusatzCent ?? 0));
  if (wurf.zahl(0) * EINS >= stoerungBp(latent, optionen.unterStundung))
    return { art: 'VOLL', betragCent: soll };
  if (wurf.zahl(1) * EINS < pw('lease.zahlung.nullAnteil')) return { art: 'NULL', betragCent: cents(0) };
  return { art: 'TEIL', betragCent: anteil(soll, bp(latent.zahlungsfaehigkeitBp)) };
}

/** Aufteilung der gezahlten Summe auf Kaltmiete und Vorauszahlung (anteilig zum Soll). */
export function zahlungAufteilen(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent' | 'minderungBp'>,
  betragCent: Cents,
): { kaltCent: Cents; bkCent: Cents } {
  const soll = sollCent(mv);
  if (soll === 0) return { kaltCent: cents(0), bkCent: cents(0) };
  const kalt = cents(Math.round((betragCent * kaltSollCent(mv)) / soll));
  return { kaltCent: kalt, bkCent: cents(betragCent - kalt) };
}

/**
 * Nachzahlung eines Rückstands (auch Verrechnung mit der Kaution): Der Rückstand enthält Kaltmiete und Vorauszahlung im
 * Verhältnis des Solls; die Buchung teilt ihn ebenso auf, damit die Vorauszahlungen für die Abrechnung vollständig sind.
 */
export function nachzahlungsBuchungen(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent' | 'minderungBp'>,
  betragCent: Cents,
): Array<{ art: 'MIETE_KALT' | 'BK_VORAUSZAHLUNG'; betragCent: Cents }> {
  const { kaltCent, bkCent } = zahlungAufteilen(mv, betragCent);
  const liste: Array<{ art: 'MIETE_KALT' | 'BK_VORAUSZAHLUNG'; betragCent: Cents }> = [];
  if (kaltCent !== 0) liste.push({ art: 'MIETE_KALT', betragCent: kaltCent });
  if (bkCent !== 0) liste.push({ art: 'BK_VORAUSZAHLUNG', betragCent: bkCent });
  return liste;
}
