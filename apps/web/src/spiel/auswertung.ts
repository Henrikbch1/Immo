/**
 * Abgeleitete Anzeigewerte für Cockpit und Posteingang. Reine Funktionen über dem Spielstand; gerechnet
 * wird nur zur Anzeige, gebucht wird ausschließlich im Rechenkern.
 */
import {
  ARTEN,
  type BuchungsArt,
  buchungenImMonat,
  jahrVon,
  type Lage,
  lebenshaltungCent,
  type MonatsAbschluss,
  type MonthIndex,
  monthIndex,
  type Nachricht,
  plusMonate,
  type Spielstand,
} from '@immo/sim-core';
import { type AbschlussAnzeige, alsNeu, imPosteingang } from './postAnzeige.ts';
import { POST_FILTER, type PostFilter } from './suche.ts';

export { POST_FILTER, type PostFilter, postFilterAusSuche } from './suche.ts';

/** Liquiditätsreserve: Kontostand geteilt durch Lebenshaltung im Monat. `null` ohne Lebenshaltung. */
export function reserveMonate(stand: Spielstand): number | null {
  const kosten = lebenshaltungCent(stand);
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

export type MonatsBereich = 'HAUSHALT' | 'OBJEKTE' | 'EINMALIG';

export interface MonatsAufteilung {
  /** Nur Gehalt und Lebenshaltung gebucht: dann reicht ein Satz, die Bereiche wären doppelt. */
  nurHaushalt: boolean;
  /** Saldo je Bereich mit Buchungen, in fester Reihenfolge; die Summe ist der Überschuss des Monats. */
  bereiche: Array<{ bereich: MonatsBereich; saldoCent: number }>;
}

const HAUSHALT_ARTEN: ReadonlySet<BuchungsArt> = new Set([
  'GEHALT',
  'LEBENSHALTUNG',
  'NEBENJOB',
  'FAMILIENDARLEHEN_RATE',
]);
const OBJEKT_ARTEN_FINANZIERUNG: ReadonlySet<BuchungsArt> = new Set(['ZINS_DARLEHEN', 'TILGUNG']);

/** Haushalt läuft jeden Monat, Objekte bündeln Betrieb und Raten, der Rest (Kauf, Darlehen, Steuern) ist einmalig. */
function bereichVon(art: BuchungsArt): MonatsBereich {
  if (HAUSHALT_ARTEN.has(art)) return 'HAUSHALT';
  if (OBJEKT_ARTEN_FINANZIERUNG.has(art)) return 'OBJEKTE';
  return ARTEN[art].stufe === 'OPERATIV' && art !== 'SONDERUMLAGE' ? 'OBJEKTE' : 'EINMALIG';
}

/** Teilt den Überschuss eines abgeschlossenen Monats nach seiner Herkunft auf (Summe = `saldoCent` des Abschlusses). */
export function monatsAufteilung(stand: Pick<Spielstand, 'journal'>, monat: MonthIndex): MonatsAufteilung {
  const summen = new Map<MonatsBereich, number>();
  let nurHaushalt = true;
  for (const b of buchungenImMonat(stand.journal, monat)) {
    if (b.art === 'START') continue;
    if (b.art !== 'GEHALT' && b.art !== 'LEBENSHALTUNG') nurHaushalt = false;
    const bereich = bereichVon(b.art);
    summen.set(bereich, (summen.get(bereich) ?? 0) + b.betragCent);
  }
  return {
    nurHaushalt,
    bereiche: (['HAUSHALT', 'OBJEKTE', 'EINMALIG'] as const).flatMap((bereich) => {
      const saldoCent = summen.get(bereich);
      return saldoCent === undefined ? [] : [{ bereich, saldoCent }];
    }),
  };
}

export type Termin =
  | { art: 'MONATSABSCHLUSS'; monat: MonthIndex }
  | { art: 'NEUES_JAHR'; monat: MonthIndex }
  /** Eine Zeit, in der etwas anders ist (Kurzarbeit, Probezeit …), ab jetzt oder ab ihrem ersten Monat. */
  | { art: 'LAGE'; monat: MonthIndex; lage: Lage }
  | { art: 'FRIST'; monat: MonthIndex; nachrichtId: string };

/** Bekannte Termine der nächsten `monate` Monate, nach Monat sortiert. */
export function demnaechst(stand: Spielstand, monate = 6): Termin[] {
  const jetzt = stand.uhr.monat;
  const bis = plusMonate(jetzt, monate);
  const termine: Termin[] = [{ art: 'MONATSABSCHLUSS', monat: jetzt }];
  const januar = monthIndex(jahrVon(jetzt) + 1, 1);
  if (januar < bis) termine.push({ art: 'NEUES_JAHR', monat: januar });
  for (const lage of stand.spieler.leben?.lagen ?? []) {
    if (lage.bis < jetzt) continue;
    termine.push({ art: 'LAGE', monat: Math.max(lage.ab, jetzt) as MonthIndex, lage });
  }
  for (const n of Object.values(stand.posteingang)) {
    if (n.status === 'OFFEN' && n.frist !== undefined && n.frist < bis) {
      termine.push({ art: 'FRIST', monat: n.frist, nachrichtId: n.id });
    }
  }
  return termine.sort((a, b) => a.monat - b.monat);
}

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
