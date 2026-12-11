/**
 * Steuerjahr, Erklärung und Bescheid (02 §2.13, Z12). Reine Funktionen auf dem Spielstand: Veranlagung (Ergebnis je Objekt, Summe,
 * Steuerwirkung) mit dem Wissen bis zu einem Monat, Schätzung bei Fristablauf, Bescheiddauer je Jahr aus dem Strom `TAX`.
 * Die Engine (`engine.ts`) und die Befehle (`befehle.ts`) benutzen nur diese Funktionen.
 */
import { bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { ergebnisJahr, summeVv } from './ergebnis.ts';
import { fenster15Stand } from './fenster15.ts';
import { steuerwirkung } from './tarif.ts';
import {
  type Bescheid,
  type BescheidArt,
  type ObjektErgebnis,
  type SteuerEingabe,
  type Steuerjahr,
  TARIF_JAHRGANG,
} from './typen.ts';

const EINS = 10_000;

export function bescheidId(jahr: number, nr: number): string {
  return `EST-${jahr}-${nr}`;
}

/** Frist der Abgabe des Jahres `jahr`: der Monat `tax.erklaerung.fristMonat` des Folgejahres. */
export function erklaerungsFrist(jahr: number): MonthIndex {
  return monthIndex(jahr + 1, pw('tax.erklaerung.fristMonat'));
}

/** Eingaben des Spielers, wie sie jetzt gelten (werden mit der Abgabe oder Schätzung eingefroren). */
export function eingabeVon(s: Pick<Spielstand, 'spieler'>): SteuerEingabe {
  const { variante, grenzsteuersatzBp, zveUebrigJahrCent } = s.spieler.steuer;
  return {
    variante,
    grenzsteuersatzBp,
    zveUebrigCent: zveUebrigJahrCent,
    ...(splittingFuer(s) ? { splitting: true } : {}),
  };
}

export interface Veranlagung {
  objekte: ObjektErgebnis[];
  summeVvCent: Cents;
  wirkungCent: Cents;
}

type Quelle = Pick<Spielstand, 'journal' | 'objekte' | 'einheiten' | 'angebote' | 'steuer' | 'verkauf'>;

/** Veranlagung eines Jahres mit dem Wissen bis `bisMonat` (ein späteres Wissen rechnet rückwirkend neu). */
export function veranlagung(s: Quelle, jahr: number, e: SteuerEingabe, bisMonat: MonthIndex): Veranlagung {
  const objekte = ergebnisJahr(s, jahr, bisMonat);
  const summe = summeVv(objekte);
  return { objekte, summeVvCent: summe, wirkungCent: wirkungVon(e, summe) };
}

export function wirkungVon(e: SteuerEingabe, summeVvCent: Cents): Cents {
  return steuerwirkung(
    cents(e.zveUebrigCent),
    summeVvCent,
    TARIF_JAHRGANG,
    e.variante,
    bp(e.grenzsteuersatzBp),
    e.splitting === true,
  ).wirkungCent;
}

/**
 * Splitting für Paare (§ 32a Abs. 5 EStG, IC-Vault [[Ehegattensplitting]], Stand 2026-12-11): Das Spiel rechnet ein Paar als
 * zusammen veranlagte Ehegatten (Vereinfachung `VEREINFACHUNG_SPLITTING_PAAR`). Wirkt nur in der Variante TARIF.
 */
export function splittingFuer(s: Pick<Spielstand, 'spieler'>): boolean {
  return s.spieler.haushalt === 'PAAR';
}

/**
 * Schätzung des Finanzamts bei Fristablauf (T0, DESIGN): ein Verlust wird nicht anerkannt (Ergebnis mindestens null), auf ein
 * positives Ergebnis kommt der Zuschlag `tax.schaetzung.zuschlag`.
 */
export function geschaetzteSumme(summeVvCent: Cents): Cents {
  if (summeVvCent <= 0) return cents(0);
  return cents(summeVvCent + roundHalfAwayFromZero((summeVvCent * pw('tax.schaetzung.zuschlag')) / EINS));
}

/** Bearbeitungsdauer in Monaten: ein Wurf je Jahr und Bescheidnummer (deterministisch, unabhängig vom Zeitpunkt der Abfrage). */
export function bescheidDauer(rng: (jahr: number, nr: number) => Zufall, jahr: number, nr: number): number {
  return rng(jahr, nr).ganz(pw('tax.bescheid.dauer.min'), pw('tax.bescheid.dauer.max'), 0);
}

export function neuerBescheid(
  jahr: number,
  nr: number,
  art: BescheidArt,
  monat: MonthIndex,
  festgesetztCent: Cents,
  vorherCent: Cents,
  v: Pick<Veranlagung, 'objekte' | 'summeVvCent'>,
  objektId?: string,
): Bescheid {
  return {
    id: bescheidId(jahr, nr),
    jahr,
    art,
    monat,
    festgesetztCent,
    vorherCent,
    saldoCent: cents(festgesetztCent - vorherCent),
    gebucht: false,
    ...(objektId ? { objektId } : {}),
    objekte: v.objekte,
    summeVvCent: v.summeVvCent,
  };
}

/** Der Bescheid des Jahres, der noch nicht gebucht ist (es gibt höchstens einen). */
export function offenerBescheid(s: Pick<Spielstand, 'steuer'>, jahr: number): Bescheid | undefined {
  return Object.keys(s.steuer.bescheide)
    .sort()
    .map((id) => s.steuer.bescheide[id] as Bescheid)
    .find((b) => b.jahr === jahr && !b.gebucht);
}

/** Alle Bescheide, nach Monat und Id sortiert (für Kalender und Oberfläche). */
export function bescheideSortiert(s: Pick<Spielstand, 'steuer'>): Bescheid[] {
  return Object.keys(s.steuer.bescheide)
    .map((id) => s.steuer.bescheide[id] as Bescheid)
    .sort((a, b) => a.monat - b.monat || (a.id < b.id ? -1 : 1));
}

/** Objekt, dessen 15-%-Grenze in diesem Wissensstand überschritten ist und das im Ergebnis des Jahres steht. */
export function ursacheObjekt(
  s: Quelle,
  objekte: readonly ObjektErgebnis[],
  bisMonat: MonthIndex,
): string | undefined {
  return objekte.find((o) => fenster15Stand(s, o.objektId, bisMonat)?.ueberschritten)?.objektId;
}

export function steuerjahrVon(monat: MonthIndex): number {
  return jahrVon(monat) - 1;
}

export type { Steuerjahr };
