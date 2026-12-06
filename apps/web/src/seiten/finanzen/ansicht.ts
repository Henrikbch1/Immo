/**
 * Aufbereitung für Liquidität (S-27) und Kredite (S-28): Filter des Kontoauszugs mit Summenzeile und Abgleich,
 * Kredittabelle mit Summe, Zinsbindungskalender. Reine Funktionen über Kernsichten.
 */
import {
  ARTEN,
  type Buchung,
  type BuchungsArt,
  type DarlehenSicht,
  darlehenSicht,
  type MonthIndex,
  type Spielstand,
} from '@immo/sim-core';

export interface AuszugFilter {
  /** Cashflow-Stufe aus `ARTEN`, leer = alle. */
  stufe?: (typeof ARTEN)[BuchungsArt]['stufe'];
  objektId?: string;
  von?: MonthIndex;
  bis?: MonthIndex;
}

export interface Auszug {
  zeilen: Buchung[];
  summeCent: number;
  /** Nur ohne Stufen- und Objektfilter ist die Summe die Veränderung des Kontostands (AK-S27-1). */
  abgleichMoeglich: boolean;
  deltaCent: number | null;
}

/** Gefilterte Buchungen, neueste zuerst, mit Summe und Abgleich gegen den Saldo. */
export function filtereAuszug(s: Pick<Spielstand, 'journal'>, f: AuszugFilter): Auszug {
  const zeilen = s.journal.filter(
    (b) =>
      (f.stufe === undefined || ARTEN[b.art].stufe === f.stufe) &&
      (f.objektId === undefined || b.objektId === f.objektId) &&
      (f.von === undefined || b.monat >= f.von) &&
      (f.bis === undefined || b.monat <= f.bis),
  );
  const summe = zeilen.reduce((a, b) => a + b.betragCent, 0);
  const abgleichMoeglich = f.stufe === undefined && f.objektId === undefined;
  let delta: number | null = null;
  if (abgleichMoeglich) {
    const saldoVor = (m: MonthIndex) =>
      s.journal.filter((b) => b.monat <= m).reduce((a, b) => a + b.betragCent, 0);
    const letzter = f.bis ?? (s.journal.at(-1)?.monat as MonthIndex | undefined);
    const erster = f.von ?? (s.journal[0]?.monat as MonthIndex | undefined);
    delta =
      letzter !== undefined && erster !== undefined
        ? saldoVor(letzter) - saldoVor((erster - 1) as MonthIndex)
        : 0;
  }
  return { zeilen: [...zeilen].reverse(), summeCent: summe, abgleichMoeglich, deltaCent: delta };
}

export interface KreditSumme {
  restschuldCent: number;
  rateCent: number;
  ursprungCent: number;
}

export interface KreditAnsicht {
  darlehen: DarlehenSicht[];
  summe: KreditSumme;
  /** Bindungsenden je Jahr, aufsteigend, mit Anzahl für den Klumpenhinweis. */
  bindungskalender: Array<{ jahr: number; anzahl: number; ids: string[] }>;
}

export function kreditAnsicht(s: Pick<Spielstand, 'darlehen' | 'bank'>): KreditAnsicht {
  const darlehen = Object.keys(s.darlehen)
    .sort()
    .map((id) => darlehenSicht(s, id))
    .filter((d) => d.status === 'AUSGEZAHLT');
  const summe = darlehen.reduce<KreditSumme>(
    (a, d) => ({
      restschuldCent: a.restschuldCent + d.restschuldCent,
      rateCent: a.rateCent + d.rateCent,
      ursprungCent: a.ursprungCent + d.ursprungCent,
    }),
    { restschuldCent: 0, rateCent: 0, ursprungCent: 0 },
  );
  const nachJahr = new Map<number, string[]>();
  for (const d of darlehen) {
    const jahr = 2000 + Math.floor(d.bindungEnde / 12);
    nachJahr.set(jahr, [...(nachJahr.get(jahr) ?? []), d.id]);
  }
  const bindungskalender = [...nachJahr.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([jahr, ids]) => ({ jahr, anzahl: ids.length, ids }));
  return { darlehen, summe, bindungskalender };
}

/** Laufzeit als „12 Jahre 3 Monate“ statt „147 Monate“ (AK-S28-2). */
export function laufzeitText(monate: number): string {
  const jahre = Math.floor(monate / 12);
  const rest = monate % 12;
  const j = jahre === 0 ? '' : `${jahre} ${jahre === 1 ? 'Jahr' : 'Jahre'}`;
  const m = rest === 0 ? '' : `${rest} ${rest === 1 ? 'Monat' : 'Monate'}`;
  return [j, m].filter(Boolean).join(' ') || '0 Monate';
}
