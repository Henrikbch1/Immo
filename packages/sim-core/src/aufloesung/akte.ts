/**
 * Die geschlossene Akte eines verkauften Objekts (Z27 T5): was der Kauf unterm Strich gebracht hat. Anders als beim Ertrag im Bestand
 * (`zerlegung.ts`) ist hier nichts mehr geschätzt: Der Verkaufspreis steht fest, und jede Buchung zählt genau einmal. Ist das Darlehen
 * abgelöst, ist der Gewinn deshalb die Summe aller Buchungen des Objekts.
 *
 * Mit dem Verkauf darf auch Verdecktes ans Licht (INV-09 schützt nur Objekte, über die du noch entscheiden kannst).
 */
import { einstandCent } from '../bestand/typen.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { ObjektMangel } from '../maengel/typen.ts';
import { preisveraenderungBp } from '../region/verlauf.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { gehoertZu, TEIL_DER_BUCHUNG } from './zerlegung.ts';

export const AKTE_TEILE = [
  'NEBENKOSTEN',
  'MIETE',
  'KOSTEN',
  'ARBEITEN',
  'ZINS',
  'PREIS',
  'VERKAUF',
  'STEUER',
] as const;
export type AkteTeil = (typeof AKTE_TEILE)[number];

export interface GeschlosseneAkte {
  objektId: string;
  /** Übergabe an dich. */
  ab: MonthIndex;
  /** Vollzug des Verkaufs. */
  bis: MonthIndex;
  monate: number;
  /** Kaufpreis, bei einer Erbschaft der Wert damals. */
  einstandCent: Cents;
  verkaufspreisCent: Cents;
  /** Alle Teile in fester Reihenfolge, auch die mit 0. */
  teile: Array<{ teil: AkteTeil; cent: Cents }>;
  gewinnCent: Cents;
  /** Eigenes Geld beim Kauf: Preis und Nebenkosten minus Darlehen; 0 bei einer Erbschaft. */
  eingesetztCent: Cents;
  /** Gewinn je Jahr im Verhältnis zum eingesetzten Geld, ohne Zinseszins; `null` unter zwölf Monaten oder ohne eigenes Geld. */
  schnittJeJahrBp: number | null;
  /** Mängel, die bis zum Verkauf im Haus steckten, ohne dass du davon wusstest. */
  uebersehen: ObjektMangel[];
  /** Was du beim Kauf erwartet hast, in deinen Worten. */
  erwartung?: string;
  /** Preisentwicklung der Region seit dem Verkauf; `null` ohne Aufzeichnung oder im Monat des Verkaufs. */
  marktSeitherBp: number | null;
}

/** `null`, solange dir das Objekt gehört oder wenn es den Verkauf nicht gibt. */
export function geschlosseneAkte(s: Spielstand, objektId: string): GeschlosseneAkte | null {
  const v = Object.hasOwn(s.verkauf.vollzogen, objektId) ? s.verkauf.vollzogen[objektId] : undefined;
  if (!v) return null;
  const o = v.objekt;
  const einstand = einstandCent(o);
  const summe: Record<AkteTeil, number> = {
    NEBENKOSTEN: 0,
    MIETE: 0,
    KOSTEN: 0,
    ARBEITEN: 0,
    ZINS: 0,
    PREIS: v.wasserfall.preisCent - einstand,
    VERKAUF: 0,
    STEUER: 0,
  };
  const gehoert = gehoertZu(o);
  let ausgezahlt = 0;
  for (const b of s.journal) {
    if (!gehoert(b)) continue;
    const teil = TEIL_DER_BUCHUNG[b.art];
    const imVerkauf = b.ursache?.typ === 'BEFEHL' && b.ursache.id === v.vorgangId;
    if (b.art === 'SPEK_STEUER') summe.STEUER += b.betragCent;
    else if (teil && imVerkauf) summe.VERKAUF += b.betragCent;
    else if (teil && teil !== 'EINKAUF' && teil !== 'MARKT' && teil !== 'ZUSTAND')
      summe[teil] += b.betragCent;
    else if (b.art === 'DARLEHEN_AUSZAHLUNG' && b.monat <= o.nlw) ausgezahlt += b.betragCent;
  }
  const teile = AKTE_TEILE.map((teil) => ({ teil, cent: cents(summe[teil]) }));
  const gewinnCent = cents(teile.reduce((n, t) => n + t.cent, 0));
  const monate = Math.max(0, v.monat - o.nlw);
  const eingesetztCent = cents(o.erbe ? 0 : Math.max(0, einstand - summe.NEBENKOSTEN - ausgezahlt));
  const erwartung = s.deals[o.dealId]?.erwartung?.text;
  return {
    objektId,
    ab: o.nlw,
    bis: v.monat,
    monate,
    einstandCent: einstand,
    verkaufspreisCent: v.wasserfall.preisCent,
    teile,
    gewinnCent,
    eingesetztCent,
    schnittJeJahrBp:
      monate >= 12 && eingesetztCent > 0
        ? roundHalfAwayFromZero((gewinnCent * 12 * 10_000) / monate / eingesetztCent)
        : null,
    uebersehen: (o.maengel ?? []).filter((m) => m.status === 'VERDECKT'),
    ...(erwartung ? { erwartung } : {}),
    marktSeitherBp: s.uhr.monat > v.monat ? preisveraenderungBp(s, o.regionId, v.monat, s.uhr.monat) : null,
  };
}
