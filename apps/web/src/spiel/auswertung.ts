/**
 * Abgeleitete Anzeigewerte für Cockpit und Posteingang. Reine Funktionen über dem Spielstand; gerechnet
 * wird nur zur Anzeige, gebucht wird ausschließlich im Rechenkern.
 */
import {
  jahrVon,
  type MonatsAbschluss,
  type MonthIndex,
  monthIndex,
  type Nachricht,
  plusMonate,
  type Spielstand,
} from '@immo/sim-core';
import { type AbschlussAnzeige, alsNeu, imPosteingang } from './postAnzeige.ts';

/** Liquiditätsreserve: Kontostand geteilt durch Lebenshaltung im Monat. `null` ohne Lebenshaltung. */
export function reserveMonate(stand: Spielstand): number | null {
  const kosten = stand.spieler.lebenshaltungMonatCent;
  if (kosten <= 0) return null;
  return Math.max(0, stand.konten.giroCent) / kosten;
}

export interface LetzterMonat {
  abschluss: MonatsAbschluss | null;
  /** Veränderung des Monatsergebnisses ggü. dem Monat davor; `null`, wenn es keinen Vormonat gibt. */
  veraenderungCent: number | null;
}

export function letzterMonat(stand: Spielstand): LetzterMonat {
  const h = stand.historie;
  const abschluss = h.at(-1) ?? null;
  const vorher = h.at(-2) ?? null;
  return {
    abschluss,
    veraenderungCent: abschluss && vorher ? abschluss.saldoCent - vorher.saldoCent : null,
  };
}

export type Termin =
  | { art: 'MONATSABSCHLUSS'; monat: MonthIndex }
  | { art: 'NEUES_JAHR'; monat: MonthIndex }
  | { art: 'FRIST'; monat: MonthIndex; nachrichtId: string };

/** Bekannte Termine der nächsten `monate` Monate, nach Monat sortiert. */
export function demnaechst(stand: Spielstand, monate = 6): Termin[] {
  const jetzt = stand.uhr.monat;
  const bis = plusMonate(jetzt, monate);
  const termine: Termin[] = [{ art: 'MONATSABSCHLUSS', monat: jetzt }];
  const januar = monthIndex(jahrVon(jetzt) + 1, 1);
  if (januar < bis) termine.push({ art: 'NEUES_JAHR', monat: januar });
  for (const n of Object.values(stand.posteingang)) {
    if (n.status === 'OFFEN' && n.frist !== undefined && n.frist < bis) {
      termine.push({ art: 'FRIST', monat: n.frist, nachrichtId: n.id });
    }
  }
  return termine.sort((a, b) => a.monat - b.monat);
}

export type PostFilter = 'offen' | 'info' | 'erledigt' | 'verpasst';
export const POST_FILTER: readonly PostFilter[] = ['offen', 'info', 'erledigt', 'verpasst'];

export function passtZuFilter(n: Nachricht, f: PostFilter): boolean {
  switch (f) {
    case 'offen':
      return n.status === 'OFFEN';
    case 'info':
      return n.status === 'INFO';
    case 'erledigt':
      return n.status === 'ENTSCHIEDEN';
    case 'verpasst':
      return n.status === 'VERFALLEN';
  }
}

/** Nachrichten eines Reiters, neueste zuerst; im selben Monat in fester Reihenfolge nach ID. */
export function nachrichten(
  stand: Spielstand,
  f: PostFilter,
  anzeige: AbschlussAnzeige = 'zeigen',
): Nachricht[] {
  return Object.values(stand.posteingang)
    .filter((n) => passtZuFilter(n, f) && imPosteingang(n, anzeige))
    .sort((a, b) => b.monat - a.monat || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function anzahlJeFilter(
  stand: Spielstand,
  anzeige: AbschlussAnzeige = 'zeigen',
): Record<PostFilter, number> {
  const z: Record<PostFilter, number> = { offen: 0, info: 0, erledigt: 0, verpasst: 0 };
  for (const n of Object.values(stand.posteingang)) {
    if (!imPosteingang(n, anzeige)) continue;
    for (const f of POST_FILTER) if (passtZuFilter(n, f)) z[f] += 1;
  }
  return z;
}

export type PostZeile = { typ: 'monat'; monat: MonthIndex } | { typ: 'nachricht'; nachricht: Nachricht };

/** Flache Liste für die virtualisierte Darstellung: Monatskopf, dann dessen Nachrichten. */
export function zeilenMitMonaten(liste: readonly Nachricht[]): PostZeile[] {
  const zeilen: PostZeile[] = [];
  let monat: MonthIndex | null = null;
  for (const n of liste) {
    if (n.monat !== monat) {
      monat = n.monat;
      zeilen.push({ typ: 'monat', monat });
    }
    zeilen.push({ typ: 'nachricht', nachricht: n });
  }
  return zeilen;
}

export function ungeleseneInfos(stand: Spielstand, anzeige: AbschlussAnzeige = 'zeigen'): number {
  return Object.values(stand.posteingang).filter((n) => n.status === 'INFO' && alsNeu(n, anzeige)).length;
}

/** Suchparameter `filter` prüfen (unbekannte Werte fallen weg). */
export function postFilterAusSuche(wert: unknown): PostFilter | undefined {
  return POST_FILTER.find((f) => f === wert);
}
