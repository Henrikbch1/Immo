/** Selbst einziehen oder vermieten (Z29 T4): was sich im Monat ändert. Reine Funktionen, ohne React. */
import {
  dasZuhause,
  type Einheit,
  jahrVon,
  type Mietgrenze,
  type MonthIndex,
  mieteEntfaelltAb,
  monthIndex,
  objektArt,
  plusMonate,
  pw,
  type Spielstand,
} from '@immo/sim-core';
import { vertragsVorschlag } from './ansicht.ts';

export interface EinzugVergleich {
  /** Miete, die du heute für deine eigene Wohnung zahlst und später sparst. */
  gespartCent: number;
  /** Ab diesem Monat fällt sie weg. */
  gespartAb: MonthIndex;
  /** Kaltmiete, die ein Mieter hier zahlen würde (Vergleichsmiete, geschätzt). */
  entgangenCent: number;
  /** Betriebskosten, die sonst der Mieter trägt. */
  nebenkostenCent: number;
  /** Gespart minus entgangene Kaltmiete und Betriebskosten, je Monat nach der Kündigungsfrist. */
  saldoCent: number;
  umzugCent: number;
  /** Solange zahlst du beide Wohnungen. */
  fristMonate: number;
}

export function einzugVergleich(
  s: Spielstand,
  a: { einheit: Pick<Einheit, 'id'>; grenze: Pick<Mietgrenze, 'vergleichsmieteCent'> },
): EinzugVergleich {
  const gespartCent = Math.min(s.spieler.finanzen.wohnkostenMonatCent, s.spieler.lebenshaltungMonatCent);
  const entgangenCent = a.grenze.vergleichsmieteCent;
  const nebenkostenCent = vertragsVorschlag(s, a.einheit.id, entgangenCent).bkCent;
  return {
    gespartCent,
    gespartAb: mieteEntfaelltAb(s.uhr.monat),
    entgangenCent,
    nebenkostenCent,
    saldoCent: gespartCent - entgangenCent - nebenkostenCent,
    umzugCent: pw('player.umzug.kosten'),
    fristMonate: pw('player.umzug.frist'),
  };
}

/** Ob die Seite den Einzug anbietet: nur bei Eigentumswohnungen. Ein Haus mit mehreren Wohnungen gehört noch nicht dazu. */
export function einzugMoeglich(s: Spielstand, e: Pick<Einheit, 'objektId'>): boolean {
  const o = s.objekte[e.objektId];
  return o !== undefined && objektArt(o) === 'ETW';
}

/**
 * Erster Monat, in dem ein Verkauf wegen Eigennutzung ohne Steuer auf den Gewinn wäre: Du wohnst seit der Übergabe dort (sofort), sonst
 * im Januar des zweiten Jahres nach dem Einzug (Verkaufsjahr und die beiden Vorjahre, das erste muss nicht voll sein).
 */
export function steuerfreiAb(einzug: MonthIndex, uebergabe: MonthIndex): MonthIndex {
  if (einzug <= uebergabe) return einzug;
  return monthIndex(jahrVon(einzug) + pw('tax.spek.eigennutzung.vorjahre'), 1);
}

export interface Zuhause {
  seit: MonthIndex;
  /** Deine alte Miete läuft noch bis zu diesem Monat (einschließlich); `null`, wenn sie schon weg ist. */
  doppeltBis: MonthIndex | null;
  gespartCent: number;
  steuerfreiAb: MonthIndex;
}

export function zuhauseAnsicht(s: Spielstand, einheit: Pick<Einheit, 'objektId'>): Zuhause | null {
  const z = dasZuhause(s);
  if (!z || z.objekt.id !== einheit.objektId) return null;
  const ab = mieteEntfaelltAb(z.seit);
  return {
    seit: z.seit,
    doppeltBis: s.uhr.monat < ab ? plusMonate(ab, -1) : null,
    gespartCent: Math.min(s.spieler.finanzen.wohnkostenMonatCent, s.spieler.lebenshaltungMonatCent),
    steuerfreiAb: steuerfreiAb(z.seit, z.objekt.nlw),
  };
}
