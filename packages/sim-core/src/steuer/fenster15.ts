/**
 * 15-%-Grenze (anschaffungsnahe Herstellungskosten, § 6 Abs. 1 Nr. 1a EStG; 02 §2.13, 11 §1.5, Z12). Instandsetzung und
 * Modernisierung eines Objekts in den ersten 36 Monaten ab dem Nutzen-Lasten-Wechsel zählen zusammen (netto, abzüglich
 * Förderung). Übersteigen sie 15 % der Gebäude-Anschaffungskosten (30.000 bei 200.000 bleibt Erhaltung, 30.001 überschreitet),
 * sind sie Herstellungskosten und schreiben über die AfA ab. Das Spiel bucht zuerst sofort und korrigiert rückwirkend.
 * Liest nur das Hauptbuch (INV-04); Aufteilen in viele Rechnungen ändert nichts (Summe über das Fenster).
 */
import { buchungenVonBis } from '../buch/journal.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import { anteil, bp, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { ERHALTUNGS_ARTEN } from './klassen.ts';
import { aufteilungVon, objektOrNull } from './select.ts';

export interface FensterBuchung {
  monat: MonthIndex;
  /** Kosten, positiv; ein Zuschuss ist negativ. */
  kostenCent: Cents;
}

export interface Fenster15Stand {
  objektId: string;
  /** Erster Monat des Fensters: der Nutzen-Lasten-Wechsel. */
  start: MonthIndex;
  /** Letzter Monat des Fensters (36 Monate ab `start`, einschließlich). */
  ende: MonthIndex;
  gebaeudeAkCent: Cents;
  schwelleCent: Cents;
  /** Netto verbraucht bis zum betrachteten Monat. */
  verbrauchtCent: Cents;
  /** Noch frei bis zur Schwelle (nie negativ). */
  restCent: Cents;
  /** Verbrauch als Anteil der Schwelle in Basispunkten (auch über 100 %). */
  anteilBp: Bp;
  ueberschritten: boolean;
  /** Erster Monat, in dem die Summe die Schwelle übersteigt. */
  ueberschrittenMonat?: MonthIndex;
  /** Das Fenster ist zum betrachteten Monat vorbei. */
  geschlossen: boolean;
  buchungen: FensterBuchung[];
}

type Quelle = Pick<Spielstand, 'journal' | 'objekte' | 'einheiten' | 'angebote' | 'steuer' | 'verkauf'>;

/** Stand des Fensters für ein Objekt, gerechnet aus den Buchungen bis einschließlich `bisMonat`. */
export function fenster15Stand(
  s: Quelle,
  objektId: string,
  bisMonat: MonthIndex,
): Fenster15Stand | undefined {
  const o = objektOrNull(s, objektId);
  const auf = aufteilungVon(s, objektId);
  // Geerbt: die drei Jahre liefen ab dem Kauf des Erblassers und sind vorbei.
  if (!o || !auf || o.erbe) return undefined;
  const start = o.nlw;
  const ende = plusMonate(start, pw('tax.fenster15.monate') - 1) as MonthIndex;
  const schwelle = anteil(auf.gebaeudeAkCent, bp(pw('tax.fenster15.schwelle')));
  const jeMonat = new Map<number, number>();
  for (const b of buchungenVonBis(s.journal, start, Math.min(ende, bisMonat))) {
    if (b.objektId !== objektId) continue;
    if (!ERHALTUNGS_ARTEN.includes(b.art)) continue;
    jeMonat.set(b.monat, (jeMonat.get(b.monat) ?? 0) - b.betragCent);
  }
  const buchungen: FensterBuchung[] = [...jeMonat.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([monat, kosten]) => ({ monat: monat as MonthIndex, kostenCent: cents(kosten) }));
  let summe = 0;
  let ueberschrittenMonat: MonthIndex | undefined;
  for (const b of buchungen) {
    summe += b.kostenCent;
    if (ueberschrittenMonat === undefined && summe > schwelle) ueberschrittenMonat = b.monat;
  }
  return {
    objektId,
    start,
    ende,
    gebaeudeAkCent: auf.gebaeudeAkCent,
    schwelleCent: schwelle,
    verbrauchtCent: cents(summe),
    restCent: cents(Math.max(0, schwelle - summe)),
    anteilBp: bp(schwelle > 0 ? roundHalfAwayFromZero((summe * 10_000) / schwelle) : 0),
    ueberschritten: ueberschrittenMonat !== undefined && summe > schwelle,
    ...(ueberschrittenMonat !== undefined && summe > schwelle ? { ueberschrittenMonat } : {}),
    geschlossen: bisMonat > ende,
    buchungen,
  };
}
