/**
 * Kontoauszug in lesbaren Posten: Ein Hausgeld bucht der Kern in über zehn Einzelbuchungen je Kostenart. Hier werden die
 * Buchungen je Monat, Objekt und Art zu einem Posten zusammengefasst, der sich aufklappen lässt. Reine Funktionen; es wird
 * nur zusammengezählt, nie gerundet oder weggelassen (Summe der Posten = Summe der Buchungen).
 */
import {
  type Buchung,
  type BuchungsArt,
  journalIndexAb,
  type MonthIndex,
  objektArt,
  type Spielstand,
} from '@immo/sim-core';
import { BETRKV_NAME } from '../seiten/weg/texte.ts';
import { BUCHUNG_TEXT } from '../spiel/texte.ts';

type Buendel = 'MIETE' | 'HAUSGELD' | 'ABRECHNUNG_WEG' | 'RATE';

const BUENDEL: Partial<Record<BuchungsArt, Buendel>> = {
  MIETE_KALT: 'MIETE',
  BK_VORAUSZAHLUNG: 'MIETE',
  HAUSGELD_UMLAGEF: 'HAUSGELD',
  HAUSGELD_NICHT_UMLAGEF: 'HAUSGELD',
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: 'HAUSGELD',
  HAUSGELD_SPITZE: 'ABRECHNUNG_WEG',
  ZINS_DARLEHEN: 'RATE',
  TILGUNG: 'RATE',
};

const BUENDEL_TEXT: Readonly<Record<Buendel, string>> = {
  MIETE: 'Miete mit Vorauszahlung',
  HAUSGELD: 'Hausgeld',
  ABRECHNUNG_WEG: 'Hausgeldabrechnung, Nachzahlung und Guthaben',
  RATE: 'Darlehensrate, Zinsen und Tilgung',
};

export interface AuszugDetail {
  schluessel: string;
  text: string;
  betragCent: number;
}

export interface AuszugPosten {
  schluessel: string;
  titel: string;
  objektId: string | null;
  betragCent: number;
  /** Zahl der Buchungen im Posten. */
  anzahl: number;
  /** Einzelheiten zum Aufklappen; leer, wenn der Posten aus einer Buchung besteht. */
  details: AuszugDetail[];
}

export interface AuszugMonat {
  monat: MonthIndex;
  posten: AuszugPosten[];
}

export interface GruppierterAuszug {
  monate: AuszugMonat[];
  /** Es gibt ältere Buchungen, die `maxPosten` abschneidet. */
  weitere: boolean;
}

/** Kontostand nach der letzten Buchung des Monats, unabhängig von einem Filter. */
export function saldoNach(journal: readonly Buchung[], monat: MonthIndex): number {
  return journal[journalIndexAb(journal, monat + 1) - 1]?.saldoNachCent ?? 0;
}

/** Name eines Objekts mit Nummer, damit zwei gleiche Wohnungen unterscheidbar bleiben. */
export function objektName(
  s: Pick<Spielstand, 'objekte' | 'verkauf'>,
  regionName: (id: string) => string,
  id: string,
): string {
  const o = s.objekte[id] ?? s.verkauf.vollzogen[id]?.objekt;
  if (!o) return `Objekt ${id}`;
  const art = objektArt(o) === 'MFH' ? 'Mehrfamilienhaus' : 'Eigentumswohnung';
  return `${id}: ${art}, ${regionName(o.regionId)}${s.objekte[id] ? '' : ' (verkauft)'}`;
}

function detailText(b: Buchung): string {
  const kosten = b.betrkvNr !== undefined ? BETRKV_NAME[b.betrkvNr] : undefined;
  // „Hausgeld“ steht schon im Posten darüber: hier reicht die Kostenart.
  if (kosten && b.art === 'HAUSGELD_UMLAGEF') return `${kosten}, umlagefähig`;
  if (kosten && b.art === 'HAUSGELD_SPITZE') return kosten;
  const text = BUCHUNG_TEXT[b.art];
  return b.einheitId && (b.art === 'MIETE_KALT' || b.art === 'BK_VORAUSZAHLUNG')
    ? `${text}, Einheit ${b.einheitId}`
    : text;
}

/**
 * Fasst Buchungen (älteste zuerst, wie im Journal) zu Posten zusammen, neuester Monat zuerst. `jeObjekt: false` bündelt über
 * alle Objekte, die Einzelheiten sind dann die Summen je Objekt. Liest von hinten und hört nach `maxPosten` auf.
 */
export function gruppiereAuszug(
  buchungen: readonly Buchung[],
  {
    maxPosten,
    jeObjekt,
    objektVon,
    name,
  }: {
    maxPosten: number;
    jeObjekt: boolean;
    objektVon: (b: Buchung) => string | null;
    name: (objektId: string) => string;
  },
): GruppierterAuszug {
  const monate: AuszugMonat[] = [];
  let anzahl = 0;
  let bis = buchungen.length;
  while (bis > 0 && anzahl < maxPosten) {
    const letzte = buchungen[bis - 1] as Buchung;
    let von = bis - 1;
    while (von > 0 && buchungen[von - 1]?.monat === letzte.monat) von -= 1;
    const gruppen = new Map<string, Buchung[]>();
    for (let i = bis - 1; i >= von; i--) {
      const b = buchungen[i] as Buchung;
      const schluessel = `${b.monat}|${BUENDEL[b.art] ?? b.art}|${jeObjekt ? (objektVon(b) ?? '') : ''}`;
      const g = gruppen.get(schluessel);
      if (g) g.push(b);
      else gruppen.set(schluessel, [b]);
    }
    const posten = [...gruppen.entries()].map(([schluessel, g]) => zuPosten(schluessel, g, objektVon, name));
    // Ein Monat bleibt ganz, solange er in die Grenze passt; nur der erste darf allein darüber liegen und wird gekürzt.
    if (monate.length > 0 && anzahl + posten.length > maxPosten) break;
    monate.push({
      monat: letzte.monat,
      posten: posten.slice(0, maxPosten - anzahl),
    });
    anzahl += posten.length;
    if (posten.length > maxPosten) return { monate, weitere: true };
    bis = von;
  }
  return { monate, weitere: bis > 0 };
}

function zuPosten(
  schluessel: string,
  g: readonly Buchung[],
  objektVon: (b: Buchung) => string | null,
  name: (objektId: string) => string,
): AuszugPosten {
  const erste = g[0] as Buchung;
  const objekte = new Set(g.map(objektVon));
  const ueberObjekte = objekte.size > 1;
  const summen = new Map<string, number>();
  // Im Journal steht das Älteste vorn, in den Einzelheiten auch: Wasser, Entwässerung, Heizung in der Reihenfolge des Plans.
  for (const b of [...g].reverse()) {
    const id = objektVon(b);
    const text = ueberObjekte ? (id ? name(id) : 'Ohne Objekt') : detailText(b);
    summen.set(text, (summen.get(text) ?? 0) + b.betragCent);
  }
  const buendel = BUENDEL[erste.art];
  return {
    schluessel,
    titel: buendel && g.length > 1 ? BUENDEL_TEXT[buendel] : BUCHUNG_TEXT[erste.art],
    objektId: ueberObjekte ? null : objektVon(erste),
    betragCent: g.reduce((a, b) => a + b.betragCent, 0),
    anzahl: g.length,
    details:
      g.length > 1 && summen.size > 1
        ? [...summen.entries()]
            .map(([text, betragCent]) => ({ schluessel: text, text, betragCent }))
            // Objekte nach Nummer (O2 vor O10), Kostenarten in der Reihenfolge des Wirtschaftsplans.
            .sort((a, b) => (ueberObjekte ? a.text.localeCompare(b.text, 'de', { numeric: true }) : 0))
        : [],
  };
}
