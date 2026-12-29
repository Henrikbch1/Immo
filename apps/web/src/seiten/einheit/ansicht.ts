/** Einheit-Seite (S-22): Vertrag, Mieter und Zustand einer vermieteten Einheit, rein aus dem Spielstand. */
import {
  cents,
  type Mietvertrag,
  type MonthIndex,
  mieteAm,
  plusMonate,
  type Spielstand,
  sollCent,
  staffelEnde,
} from '@immo/sim-core';
import { euro, monatLang } from '../../spiel/texte.ts';

/** Zahlungseingang eines Monats gegen das Soll (Kaltmiete und Vorauszahlung), aus dem Journal. */
export type ZahlungsStand = 'VOLL' | 'TEIL' | 'AUSFALL';

export interface ZahlungsMonat {
  monat: MonthIndex;
  sollCent: number;
  istCent: number;
  stand: ZahlungsStand;
}

export interface MietPeriode {
  ab: MonthIndex;
  kaltmieteCent: number;
  /** Änderung gegenüber der Periode davor; bei der ersten `null`. */
  aenderungCent: number | null;
}

const HISTORIE_MONATE = 24;

export interface EinheitSicht {
  einheitId: string;
  objektId: string;
  mvId: string | null;
  kaltmieteCent: number | null;
  vertragsart: string | null;
  beginn: MonthIndex | null;
  letzteErhoehung: MonthIndex | null;
  rueckstandCent: number;
  vormerkung: 'VORGEMERKT' | 'ZUGESTIMMT' | 'ABGELEHNT' | 'KLAGE' | null;
  /** Die letzten bis zu 24 abgeschlossenen Monate seit Mietbeginn, älteste zuerst. */
  zahlungen: ZahlungsMonat[];
  miethistorie: MietPeriode[];
}

const ART_TEXT: Readonly<Record<string, string>> = {
  STANDARD: 'Standardmietvertrag',
  INDEX: 'Indexmiete',
  STAFFEL: 'Staffelmiete',
};

/** Art des Vertrags, bei einer Staffel mit der nächsten Stufe. */
function vertragsartText(mv: Mietvertrag, monat: MonthIndex): string {
  const art = ART_TEXT[mv.art] ?? mv.art;
  const naechste = mv.staffel?.find((x) => x.ab > monat);
  if (naechste) return `${art}, ab ${monatLang(naechste.ab)} ${euro(naechste.kaltmieteCent, true)}`;
  const ende = staffelEnde(mv);
  if (ende === null) return art;
  return monat < ende
    ? `${art}, letzte Stufe erreicht, bis ${monatLang((ende - 1) as MonthIndex)} fest`
    : `${art}, ausgelaufen`;
}

export function einheitSicht(s: Spielstand, einheitId: string): EinheitSicht | null {
  const e = s.einheiten[einheitId];
  if (!e) return null;
  const mv = e.mvId ? s.mietvertraege[e.mvId] : undefined;
  return {
    einheitId,
    objektId: e.objektId,
    mvId: mv?.id ?? null,
    kaltmieteCent: mv?.kaltmieteCent ?? null,
    vertragsart: mv ? vertragsartText(mv, s.uhr.monat) : null,
    beginn: mv?.beginn ?? null,
    letzteErhoehung: mv?.letzteErhoehung ?? null,
    rueckstandCent: mv?.rueckstandCent ?? 0,
    vormerkung: mv?.vormerkung?.stand ?? null,
    zahlungen: mv ? zahlungsreihe(s, mv) : [],
    miethistorie: mv ? miethistorie(mv) : [],
  };
}

type Vertrag = Spielstand['mietvertraege'][string];

/**
 * Soll gegen Ist je Monat aus dem Journal, ab Mietbeginn oder Übergabe (Kaltmiete laut Historie, gemindert wie im Kern, und Vorauszahlung). Eine Nachzahlung erscheint im
 * Monat, in dem sie einging; der Monat gilt dann als voll bezahlt. Der laufende Monat ist noch offen und fehlt.
 */
export function zahlungsreihe(s: Spielstand, mv: Vertrag): ZahlungsMonat[] {
  const bis = s.uhr.monat;
  // Übernommene Verträge beginnen beim Verkäufer; gezahlt wird an dich erst ab der Übergabe.
  const objektId = s.einheiten[mv.einheitId]?.objektId;
  const uebergabe = objektId ? (s.objekte[objektId]?.nlw ?? mv.beginn) : mv.beginn;
  const ab = Math.max(mv.beginn, uebergabe, plusMonate(bis, -HISTORIE_MONATE)) as MonthIndex;
  const ende = mv.ende ?? bis;
  const ist = new Map<number, number>();
  for (const b of s.journal) {
    if (b.einheitId !== mv.einheitId || b.monat < ab || b.monat >= bis) continue;
    if (b.art !== 'MIETE_KALT' && b.art !== 'BK_VORAUSZAHLUNG') continue;
    ist.set(b.monat, (ist.get(b.monat) ?? 0) + b.betragCent);
  }
  const reihe: ZahlungsMonat[] = [];
  for (let m = ab; m < bis && m < ende; m = plusMonate(m, 1)) {
    const soll = sollCent({ ...mv, kaltmieteCent: cents(mieteAm(mv, m)) });
    const istCent = ist.get(m) ?? 0;
    const stand: ZahlungsStand = istCent >= soll ? 'VOLL' : istCent > 0 ? 'TEIL' : 'AUSFALL';
    reihe.push({ monat: m, sollCent: soll, istCent, stand });
  }
  return reihe;
}

/** Kaltmiete je Zeitraum seit Mietbeginn (Erhöhungen und Staffelstufen). */
export function miethistorie(mv: Vertrag): MietPeriode[] {
  const h = mv.historie ?? [{ ab: mv.beginn, kaltmieteCent: mv.kaltmieteCent }];
  return h.map((x, i) => ({
    ab: x.ab,
    kaltmieteCent: x.kaltmieteCent,
    aenderungCent: i === 0 ? null : x.kaltmieteCent - (h[i - 1]?.kaltmieteCent ?? x.kaltmieteCent),
  }));
}
