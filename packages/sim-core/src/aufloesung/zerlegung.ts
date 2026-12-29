/**
 * Woraus der Ertrag eines Objekts besteht (Z26 T5): Wert heute minus Preis, dazu alles, was seit dem Kauf aufs Konto kam oder davon
 * abging. Jede Buchung zählt genau einmal, deshalb ist die Summe der Teile der Ertrag auf den Cent. Tilgung ist kein Teil davon: Das
 * Geld wechselt nur vom Konto in die Wohnung. Steuern fehlen, weil das Finanzamt sie für alle Objekte zusammen rechnet.
 *
 * Reine Sicht. Verdeckte Mängel kommen nicht vor (INV-09): gerechnet wird mit dem, was du über das Objekt weißt.
 */
import { mitHeutigerMarktmiete } from '../angebote/marktmiete.ts';
import type { AngebotWahrheit } from '../angebote/typen.ts';
import { einstandCent, type Objekt } from '../bestand/typen.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import type { BuchungsArt } from '../buch/arten.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { bekannteMaengel } from '../maengel/select.ts';
import { indexStand } from '../region/verlauf.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';

export const ERTRAG_TEILE = [
  'EINKAUF',
  'NEBENKOSTEN',
  'MIETE',
  'KOSTEN',
  'ARBEITEN',
  'ZINS',
  'MARKT',
  'ZUSTAND',
] as const;
export type ErtragTeil = (typeof ERTRAG_TEILE)[number];

/** Teil je Buchungsart; `null`: kein Ertrag (Kaufpreis und Darlehen stecken im Wert, Privates und Steuern gehören nicht zum Objekt). */
export const TEIL_DER_BUCHUNG: Readonly<Record<BuchungsArt, ErtragTeil | null>> = {
  START: null,
  GEHALT: null,
  LEBENSHALTUNG: null,
  KORREKTUR: null,
  BESICHTIGUNG: 'NEBENKOSTEN',
  UNTERLAGEN: 'NEBENKOSTEN',
  GUTACHTER: 'NEBENKOSTEN',
  KAUFPREIS: null,
  GREST: 'NEBENKOSTEN',
  NOTAR_GRUNDBUCH: 'NEBENKOSTEN',
  MAKLER_KAUF: 'NEBENKOSTEN',
  DARLEHEN_AUSZAHLUNG: null,
  ZINS_DARLEHEN: 'ZINS',
  TILGUNG: null,
  BEWERBERPRUEFUNG: 'KOSTEN',
  MIETE_KALT: 'MIETE',
  BK_VORAUSZAHLUNG: 'KOSTEN',
  HAUSGELD_UMLAGEF: 'KOSTEN',
  HAUSGELD_NICHT_UMLAGEF: 'KOSTEN',
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: 'KOSTEN',
  HAUSGELD_SPITZE: 'KOSTEN',
  GRUNDSTEUER: 'KOSTEN',
  SONDERUMLAGE: 'ARBEITEN',
  NKA_SALDO: 'KOSTEN',
  VERMARKTUNG: 'KOSTEN',
  RECHTSKOSTEN_MIETER: 'KOSTEN',
  VERWALTER_HONORAR: 'KOSTEN',
  VERSICHERUNG_PRAEMIE: 'KOSTEN',
  VERSICHERUNG_LEISTUNG: 'ARBEITEN',
  INSTANDHALTUNG: 'ARBEITEN',
  MODERNISIERUNG: 'ARBEITEN',
  FOERDERZUSCHUSS: 'ARBEITEN',
  EST_BESCHEID: null,
  GUTACHTEN: 'KOSTEN',
  VERKAUF_ERLOES: null,
  VERKAUF_MAKLER: 'KOSTEN',
  VERKAUF_NOTAR: 'KOSTEN',
  SPEK_STEUER: null,
  NEBENJOB: null,
  FAMILIENDARLEHEN: null,
  FAMILIENDARLEHEN_RATE: null,
  NETZWERK: null,
  UMZUG: null,
};

export interface ErtragZerlegung {
  objektId: string;
  /** Übergabe; ab hier zählt die Zeit. */
  ab: MonthIndex;
  /** Abgeschlossene Monate seit der Übergabe. */
  monate: number;
  /** Alle Teile in fester Reihenfolge, auch die mit 0. */
  teile: Array<{ teil: ErtragTeil; cent: Cents }>;
  ertragCent: Cents;
  /** Bisher getilgt: steckt jetzt in der Wohnung, zählt nicht als Ertrag. */
  getilgtCent: Cents;
  /** Eigenes Geld beim Kauf: Preis und Nebenkosten minus Darlehen. */
  eingesetztCent: Cents;
  /** Ertrag je Jahr im Verhältnis zum eingesetzten Geld, ohne Zinseszins; `null` im ersten Jahr oder ohne eigenes Geld. */
  schnittJeJahrBp: number | null;
}

/** Trifft jede Buchung, die zu diesem Objekt gehört: direkt, über den Kauf oder über eines seiner Darlehen. */
export function gehoertZu(o: Objekt): (b: Buchung) => boolean {
  const darlehen = new Set(o.darlehenIds);
  return (b) =>
    b.objektId === o.id ||
    (b.objektId === undefined && b.dealId === o.dealId) ||
    (b.darlehenId !== undefined && darlehen.has(b.darlehenId));
}

/** Das Objekt, wie du es heute kennst, und dasselbe Objekt vor deinen Reparaturen (mit den Mängeln, die du behoben hast). */
function wissen(o: Objekt, wahr: AngebotWahrheit): { heute: AngebotWahrheit; damals: AngebotWahrheit } {
  if (o.maengel === undefined) return { heute: wahr, damals: wahr };
  return {
    heute: { ...wahr, maengel: bekannteMaengel(o) },
    damals: { ...wahr, maengel: o.maengel.filter((m) => m.status !== 'VERDECKT') },
  };
}

/** Modellwert des Objekts im Monat `monat`, so wie du es kennst; `null`, wenn der Marktverlauf nicht so weit zurückreicht. */
export function wertIm(
  s: Spielstand,
  welt: Welt,
  o: Objekt,
  wahr: AngebotWahrheit,
  monat: MonthIndex,
): Cents | null {
  const region = s.regionen[o.regionId];
  const idx = indexStand(s, o.regionId, monat);
  if (!region || !idx) return null;
  const statisch = regionStatisch(welt, o.regionId);
  const damals = { ...region, ...idx };
  return wertKern(statisch, damals, mitHeutigerMarktmiete(statisch, damals, wahr));
}

export function ertragZerlegen(s: Spielstand, welt: Welt, objektId: string): ErtragZerlegung | null {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  const a = o ? s.angebote[o.angebotId] : undefined;
  if (!o || !a) return null;
  const { heute, damals } = wissen(o, a.wahr);
  const wertHeute = wertIm(s, welt, o, heute, s.uhr.monat);
  const wertVorArbeiten = wertIm(s, welt, o, damals, s.uhr.monat);
  if (wertHeute === null || wertVorArbeiten === null) return null;
  // Ohne aufgezeichneten Markt beim Kauf (ältere Spielstände) steht die ganze Wertänderung beim Markt.
  const preis = einstandCent(o);
  const wertBeimKauf = wertIm(s, welt, o, damals, o.nlw) ?? preis;

  const summe: Record<ErtragTeil, number> = {
    EINKAUF: wertBeimKauf - preis,
    NEBENKOSTEN: 0,
    MIETE: 0,
    KOSTEN: 0,
    ARBEITEN: 0,
    ZINS: 0,
    MARKT: wertVorArbeiten - wertBeimKauf,
    ZUSTAND: wertHeute - wertVorArbeiten,
  };
  const gehoert = gehoertZu(o);
  let getilgt = 0;
  let ausgezahlt = 0;
  for (const b of s.journal) {
    if (!gehoert(b)) continue;
    const teil = TEIL_DER_BUCHUNG[b.art];
    if (teil) summe[teil] += b.betragCent;
    else if (b.art === 'TILGUNG') getilgt -= b.betragCent;
    // Spätere Darlehen lösen alte ab oder finanzieren Arbeiten, sie senken nicht, was du beim Kauf selbst gezahlt hast.
    else if (b.art === 'DARLEHEN_AUSZAHLUNG' && b.monat <= o.nlw) ausgezahlt += b.betragCent;
  }
  const teile = ERTRAG_TEILE.map((teil) => ({ teil, cent: cents(summe[teil]) }));
  const ertragCent = teile.reduce((n, t) => n + t.cent, 0);
  const monate = Math.max(0, s.uhr.monat - o.nlw);
  const eingesetztCent = Math.max(0, preis - summe.NEBENKOSTEN - ausgezahlt);
  return {
    objektId,
    ab: o.nlw,
    monate,
    teile,
    ertragCent: cents(ertragCent),
    getilgtCent: cents(getilgt),
    eingesetztCent: cents(eingesetztCent),
    schnittJeJahrBp:
      monate >= 12 && eingesetztCent > 0
        ? roundHalfAwayFromZero((ertragCent * 12 * 10_000) / monate / eingesetztCent)
        : null,
  };
}

export interface WertPunkt {
  monat: MonthIndex;
  wertCent: Cents;
  restschuldCent: Cents;
}

const SCHRITT = 3;

/** Marktwert (Modell) und Restschuld seit der Übergabe, je Quartal und für heute. Leer, solange kein Monat vergangen ist. */
export function wertVerlauf(s: Spielstand, welt: Welt, objektId: string): WertPunkt[] {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  const a = o ? s.angebote[o.angebotId] : undefined;
  if (!o || !a || s.uhr.monat <= o.nlw) return [];
  const { heute } = wissen(o, a.wahr);
  // Restschuld rückwärts: heutiger Stand jedes Darlehens plus alles, was danach getilgt wurde.
  const darlehen = Object.values(s.darlehen).filter((d) => d.objektId === o.id && d.status !== 'ZUGESAGT');
  const tilgungen = s.journal.filter((b) => b.art === 'TILGUNG');
  // Nach einer Umschuldung trägt das Darlehen den Monat des neuen Vertrags; die Schuld besteht seit der ersten Auszahlung.
  const seit = new Map<string, MonthIndex>();
  for (const b of s.journal)
    if (b.art === 'DARLEHEN_AUSZAHLUNG' && b.darlehenId !== undefined && !seit.has(b.darlehenId))
      seit.set(b.darlehenId, b.monat);
  const schuldIm = (monat: MonthIndex): number => {
    let summe = 0;
    for (const d of darlehen) {
      const ab = seit.get(d.id) ?? d.auszahlung;
      if (ab === undefined || ab > monat) continue;
      summe += d.restschuldCent;
      for (const b of tilgungen) if (b.darlehenId === d.id && b.monat > monat) summe -= b.betragCent;
    }
    return summe;
  };
  const punkte: WertPunkt[] = [];
  const nimm = (monat: MonthIndex): void => {
    const wertCent = wertIm(s, welt, o, heute, monat);
    if (wertCent === null) return;
    punkte.push({ monat, wertCent, restschuldCent: cents(schuldIm(monat)) });
  };
  for (let m = o.nlw; m < s.uhr.monat; m = plusMonate(m, SCHRITT)) nimm(m);
  nimm(s.uhr.monat);
  return punkte;
}
