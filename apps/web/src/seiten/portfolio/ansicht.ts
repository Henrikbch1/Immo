/**
 * Ansicht der Portfolio-Übersicht (S-20): Spalten je Linse, Sortierung, Gruppierung und Listeneinträge für die
 * virtualisierte Tabelle. Reine Funktionen über der Projektion `portfolio()`; die Zahlen kommen alle aus dem Kern,
 * hier wird nur geordnet und formatiert. Ein Linsenwechsel rechnet nichts neu.
 */
import type { Kennzahl, Linse, Portfolio, PortfolioZeile, Stufe } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { anzahlMonate, euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import type { GruppeId, SortId } from './suche.ts';
import { OBJEKTART_TEXT } from './texte.ts';

export interface Spalte {
  id: string;
  titel: string;
  text: (z: PortfolioZeile) => string;
}

const k = (z: PortfolioZeile, linse: Linse, i: number): Kennzahl | undefined => z.werte[linse][i];
const wert = (z: PortfolioZeile, linse: Linse, i: number): number => k(z, linse, i)?.wert ?? 0;

const betrag =
  (linse: Linse, i: number, mitVorzeichen = false) =>
  (z: PortfolioZeile) =>
    mitVorzeichen ? euroMitVorzeichen(wert(z, linse, i), true) : euro(wert(z, linse, i), true);

/** Vier Spalten je Linse; die ersten drei zeigen die Karten auf dem Handy. */
export const SPALTEN: Readonly<Record<Linse, readonly Spalte[]>> = {
  CASHFLOW: [
    { id: 'cf', titel: 'Cashflow im Monat', text: betrag('CASHFLOW', 0, true) },
    { id: 'rate', titel: 'Rate', text: betrag('CASHFLOW', 1) },
    {
      id: 'leer',
      titel: 'Leere Einheiten',
      text: (z) => `${formatZahl(wert(z, 'CASHFLOW', 2))} von ${formatZahl(z.einheiten)}`,
    },
  ],
  FINANZIERUNG: [
    { id: 'restschuld', titel: 'Restschuld', text: betrag('FINANZIERUNG', 0) },
    {
      id: 'zins',
      titel: 'Sollzins',
      text: (z) =>
        wert(z, 'FINANZIERUNG', 0) > 0 ? formatProzentAusBp(wert(z, 'FINANZIERUNG', 1)) : 'keiner',
    },
    {
      id: 'bindung',
      titel: 'Zinsbindung endet in',
      text: (z) => {
        const m = wert(z, 'FINANZIERUNG', 2);
        return m < 0 ? 'kein Darlehen' : m === 0 ? 'jetzt' : anzahlMonate(m);
      },
    },
    { id: 'beleihung', titel: 'Beleihung', text: (z) => formatProzentAusBp(wert(z, 'FINANZIERUNG', 3), 1) },
  ],
  RISIKO: [
    {
      id: 'punkte',
      titel: 'Warnzeichen',
      text: (z) => formatZahl(wert(z, 'RISIKO', 0)),
    },
    { id: 'leerstand', titel: 'Leerstandsquote', text: (z) => formatProzentAusBp(wert(z, 'RISIKO', 1), 0) },
    { id: 'rueckstand', titel: 'Mietrückstand', text: betrag('RISIKO', 2) },
    {
      id: 'zustand',
      titel: 'Zustand der Bauteile',
      text: (z) => {
        const n = wert(z, 'RISIKO', 3);
        return n < 0 ? 'unbekannt' : `${formatZahl(n)} von 100, geschätzt`;
      },
    },
  ],
  STEUERN: [
    { id: 'vv', titel: 'Ergebnis V+V im Jahr', text: betrag('STEUERN', 0, true) },
    { id: 'afa', titel: 'Abschreibung im Jahr', text: betrag('STEUERN', 1) },
  ],
  WERT: [
    { id: 'marktwert', titel: 'Marktwert (Mitte des Bands)', text: betrag('WERT', 0) },
    {
      id: 'delta',
      titel: 'Seit dem Kauf',
      text: (z) => {
        const d = wert(z, 'WERT', 1);
        return `${d > 0 ? '+' : d < 0 ? '−' : ''}${formatProzentAusBp(Math.abs(d), 1)}`;
      },
    },
    { id: 'ek', titel: 'Eigenkapital im Objekt', text: betrag('WERT', 2, true) },
  ],
};

const STUFE_RANG: Readonly<Record<Stufe, number>> = { KRITISCH: 0, ACHTUNG: 1, GUT: 2 };

/** `O2` vor `O10`. */
export function naturlich(a: string, b: string): number {
  return Number(a.replace(/^\D+/, '')) - Number(b.replace(/^\D+/, ''));
}

export function sortiere(zeilen: readonly PortfolioZeile[], sort: SortId, linse: Linse): PortfolioZeile[] {
  const kopie = [...zeilen];
  const nachId = (a: PortfolioZeile, b: PortfolioZeile) => naturlich(a.objekt, b.objekt);
  if (sort === 'bewertung')
    return kopie.sort(
      (a, b) => STUFE_RANG[a.bewertung[linse].stufe] - STUFE_RANG[b.bewertung[linse].stufe] || nachId(a, b),
    );
  if (sort === 'wert') return kopie.sort((a, b) => wert(a, linse, 0) - wert(b, linse, 0) || nachId(a, b));
  return kopie.sort(nachId);
}

export function gruppenSchluessel(z: PortfolioZeile, gruppe: GruppeId): string {
  if (gruppe === 'REGION') return z.regionId;
  if (gruppe === 'OBJEKTART') return z.art;
  if (gruppe === 'BANK') return z.banken[0] ?? 'ohne';
  return '';
}

export type Eintrag =
  | {
      art: 'gruppe';
      schluessel: string;
      titel: string;
      objekte: number;
      marktwertCent: number;
      cashflowCent: number;
    }
  | { art: 'zeile'; zeile: PortfolioZeile };

export function gruppenTitel(
  gruppe: GruppeId,
  schluessel: string,
  regionName: (id: string) => string,
): string {
  if (gruppe === 'REGION') return regionName(schluessel);
  if (gruppe === 'OBJEKTART') return OBJEKTART_TEXT[schluessel as keyof typeof OBJEKTART_TEXT] ?? schluessel;
  if (gruppe === 'BANK') return schluessel === 'ohne' ? 'Ohne Darlehen' : `Bank ${schluessel}`;
  return '';
}

/** Flache Liste für die virtualisierte Tabelle: bei Gruppierung mit Kopfzeile je Gruppe samt Summen aus dem Kern. */
export function eintraege(
  p: Portfolio,
  linse: Linse,
  sort: SortId,
  gruppe: GruppeId,
  regionName: (id: string) => string,
): Eintrag[] {
  const sortiert = sortiere(p.zeilen, sort, linse);
  if (gruppe === 'KEINE') return sortiert.map((zeile) => ({ art: 'zeile', zeile }));
  const nach = new Map<string, PortfolioZeile[]>();
  for (const z of sortiert) {
    const s = gruppenSchluessel(z, gruppe);
    nach.set(s, [...(nach.get(s) ?? []), z]);
  }
  const liste: Eintrag[] = [];
  for (const s of [...nach.keys()].sort()) {
    const mitglieder = nach.get(s) ?? [];
    liste.push({
      art: 'gruppe',
      schluessel: s,
      titel: gruppenTitel(gruppe, s, regionName),
      objekte: mitglieder.length,
      marktwertCent: mitglieder.reduce((a, z) => a + wert(z, 'WERT', 0), 0),
      cashflowCent: mitglieder.reduce((a, z) => a + wert(z, 'CASHFLOW', 0), 0),
    });
    for (const zeile of mitglieder) liste.push({ art: 'zeile', zeile });
  }
  return liste;
}

export function objektTitel(z: PortfolioZeile, regionName: string): string {
  return `${z.objekt}: ${OBJEKTART_TEXT[z.art]}, ${regionName}`;
}

/** „3 von 6 vermietet“ als Text (Status nie nur über Farbe). */
export function vermietetText(z: PortfolioZeile): string {
  return `${formatZahl(z.vermietet)} von ${formatZahl(z.einheiten)} vermietet`;
}

export function auswahlText(n: number): string {
  return n === 1 ? '1 Objekt ausgewählt' : `${formatZahl(n)} Objekte ausgewählt`;
}
