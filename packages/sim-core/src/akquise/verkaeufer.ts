/**
 * Verkäuferreaktion (02 §2.4): verdeckter Reservationspreis, Antwort auf ein Gebot, Gegenangebot. Alles reine
 * Funktionen. Die Antwort hängt nur vom Gebot, vom verdeckten Reservationspreis und einem Wurf ab, den der Aufrufer aus
 * dem Strom `NEGOTIATION` (Schlüssel dealId, Runde) zieht, daher gleiche Antwort bei gleichem Seed (INV-07).
 */

import type { VerkaeuferMotiv } from '../angebote/typen.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { Zufall } from '../kern/zufall.ts';
import type { MarktPhase } from '../region/typen.ts';
import { type AkquiseParameter, akquiseParameter } from './parameter.ts';
import type { AngebotsWissen, Deal, Gebot } from './typen.ts';

const EINS = 10_000;

/**
 * Verhandlungsbereitschaft in Basispunkten: Spanne der Phase (am Wurf `u` in [0, 1)) mal Motivfaktor plus
 * Verweildauer auf dem Markt, höchstens der Deckel.
 */
export function verhandlungsbereitBp(
  motiv: VerkaeuferMotiv,
  phase: MarktPhase,
  alterMonate: number,
  u: number,
  p: AkquiseParameter = akquiseParameter(),
): number {
  const [min, max] = p.nachlassBp[phase];
  const basis = min + u * (max - min);
  const mit = (basis * p.motivFaktorBp[motiv]) / EINS + Math.max(0, alterMonate) * p.verweildauerBp;
  return Math.min(p.deckelBp, roundHalfAwayFromZero(mit));
}

/** Reservationspreis = Fair-Preis × (1 − Verhandlungsbereitschaft), gerundet auf Cent. */
export function reservationspreis(
  fairCent: Cents,
  motiv: VerkaeuferMotiv,
  phase: MarktPhase,
  alterMonate: number,
  u: number,
  p: AkquiseParameter = akquiseParameter(),
): Cents {
  const bereit = verhandlungsbereitBp(motiv, phase, alterMonate, u, p);
  return cents(roundHalfAwayFromZero((fairCent * (EINS - bereit)) / EINS));
}

/**
 * Verhandlungshebel (02 §2.4, ZF): Anteil der belegten Mängelkosten, um den der Verkäufer seine Forderung und seinen
 * Reservationspreis senkt. Es zählen nur Befunde aus Unterlagen oder Gutachten; ein Verdacht senkt nichts.
 */
export function befundHebelCent(
  befunde: AngebotsWissen['befunde'] | undefined,
  p: AkquiseParameter = akquiseParameter(),
): Cents {
  let summe = 0;
  for (const kosten of Object.values(befunde ?? {})) summe += kosten;
  return cents(roundHalfAwayFromZero((summe * p.befundAnteilBp) / EINS));
}

/**
 * Reservationspreis, wie der Verkäufer ihn jetzt anlegt: um den Hebel belegter Mängel gesenkt und nie über seiner aktuellen
 * Forderung (`forderungCent`, bereits nach dem Hebel).
 */
export function wirksamerReservationspreis(d: Deal, forderungCent: Cents, hebelCent = 0): Cents {
  return cents(Math.max(0, Math.min(d.verdeckt.reservationCent - hebelCent, forderungCent)));
}

/**
 * Antwort des Verkäufers: Gebot ab dem Angebotspreis wird immer angenommen. Gebote sind ganze Euro, daher zählt der
 * Angebotspreis abgerundet auf volle Euro (ein Gebot über 72.765 € trifft eine Forderung von 72.765,23 €). Ab dem Reservationspreis steigt die
 * Annahmewahrscheinlichkeit linear von `acq.verhandlung.annahme.min` auf 100 %, sonst Gegenangebot. Unter
 * Reservationspreis × (1 − Ablehnungsabstand) lehnt er ab, ohne den Wurf zu befragen.
 */
export function verkaeuferAntwort(
  d: Deal,
  gebot: Pick<Gebot, 'preisCent'>,
  angebotspreisCent: Cents,
  wurf: Zufall,
  p: AkquiseParameter = akquiseParameter(),
  /** Hebel belegter Mängel; `angebotspreisCent` ist dann die schon gesenkte Forderung. */
  hebelCent = 0,
): NonNullable<Gebot['antwort']> {
  const res = wirksamerReservationspreis(d, angebotspreisCent, hebelCent);
  if (gebot.preisCent >= Math.floor(angebotspreisCent / 100) * 100) return 'ANGENOMMEN';
  // Rückschritt: wer unter sein eigenes früheres Gebot geht, bekommt eine Absage (02 §3.2, kein Gratis-Neuwurf).
  const frueher = d.gebote.filter((x) => x.antwort !== undefined).map((x) => x.preisCent);
  if (frueher.some((x) => gebot.preisCent < x)) return 'ABGELEHNT';
  if (gebot.preisCent < (res * (EINS - p.ablehnungsabstandBp)) / EINS) return 'ABGELEHNT';
  if (gebot.preisCent < res) return 'GEGEN';
  const spanne = angebotspreisCent - res;
  const wahrscheinlichkeit =
    spanne <= 0 ? EINS : p.annahmeMinBp + ((EINS - p.annahmeMinBp) * (gebot.preisCent - res)) / spanne;
  return wurf.zahl(0) * EINS < wahrscheinlichkeit ? 'ANGENOMMEN' : 'GEGEN';
}

/**
 * Faktor auf die monatliche Wegkaufrate eines Angebots nach der Zahl deiner Gebote (02 §2.4, §3.2): zügig verhandeln (bis
 * `acq.verhandlung.runden.zuegig` Gebote) senkt die Rate um den Bonus, jede weitere Runde erhöht sie um
 * `acq.wegkauf.rundenAufschlag`, höchstens auf `acq.wegkauf.rundenFaktorMax`. Ohne Gebot 1. Dauerverhandeln hat damit eine Folge.
 * Ist deine Finanzierung belegt (Z24: Bestätigung über dem Preis oder angenommenes Darlehen), sinkt das Ergebnis um
 * `acq.wegkauf.bestaetigungsBonus`.
 */
export function wegkaufFaktorBp(
  gebote: number,
  p: AkquiseParameter = akquiseParameter(),
  bestaetigt = false,
): number {
  if (gebote <= 0) return EINS;
  const faktor =
    gebote <= p.rundenZuegig
      ? EINS - p.wegkaufBonusBp
      : Math.min(p.wegkaufFaktorMaxBp, EINS + p.rundenAufschlagBp * (gebote - p.rundenZuegig));
  return bestaetigt ? Math.floor((faktor * (EINS - p.bestaetigungsBonusBp)) / EINS) : faktor;
}

/**
 * Gegenangebot: Mitte zwischen Gebot und Forderung, auf `acq.verhandlung.rundung` aufgerundet, nie unter dem
 * Reservationspreis, nie unter dem Gebot und nie über der Forderung.
 */
export function gegenangebot(
  gebotCent: Cents,
  forderungCent: Cents,
  reservationCent: Cents,
  rundungCent: number = akquiseParameter().rundungCent,
): Cents {
  const mitte = (gebotCent + forderungCent) / 2;
  const gerundet = Math.ceil(mitte / rundungCent) * rundungCent;
  return cents(Math.min(forderungCent, Math.max(gerundet, reservationCent, gebotCent)));
}
