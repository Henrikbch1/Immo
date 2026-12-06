/**
 * Mietrechtsregeln aus `@immo/data` für den Kern (Z9 T1): ISO-Daten werden Monatsindizes, Gebiete ARS-Präfixe.
 * Der Kern importiert `@immo/data` nicht (04 §3); diese Brücke liegt im Web.
 */
import { type Bundesregel, bundesregeln, type RegionalRegel, regionaleRegeln } from '@immo/data';
import { type MonthIndex, monthIndex, type RegelStatisch } from '@immo/sim-core';
import { statusAusDaten } from '../regionen/land.ts';

const KONFLIKT = /offen|widerspr|verschieden/i;

function teile(iso: string): { jahr: number; monat: number; tag: number } {
  const [j, m, t] = iso.split('-').map(Number);
  return { jahr: j ?? 0, monat: m ?? 1, tag: t ?? 1 };
}

/** Erster Monat, in dem die Regel gilt: Beginn am Monatsersten gilt in diesem Monat, sonst erst im Folgemonat. */
export function monatAb(iso: string): MonthIndex {
  const { jahr, monat, tag } = teile(iso);
  if (jahr < 2000) return monthIndex(2000, 1);
  return (monthIndex(jahr, monat) + (tag > 1 ? 1 : 0)) as MonthIndex;
}

/** Erster Monat ohne die Regel: das Ende ist inklusive, der Monatserste danach gilt nicht mehr. */
export function monatBisExklusiv(iso: string): MonthIndex {
  const { jahr, monat } = teile(iso);
  return (monthIndex(jahr, monat) + 1) as MonthIndex;
}

/** Kreisfreie Städte führen die Gemeinde mit Kreisnummer plus sieben Nullen; die Region kennt nur die Kreisnummer. */
export function arsPraefixe(arsListe: readonly string[]): string[] {
  const ergebnis = new Set<string>();
  for (const ars of arsListe) {
    ergebnis.add(ars);
    if (ars.length === 12 && ars.endsWith('0000000')) ergebnis.add(ars.slice(0, 5));
  }
  return [...ergebnis].sort();
}

/** 12-stellige ARS einer Region, wenn nur die Kreisnummer bekannt ist und eine Regel die kreisfreie Stadt führt. */
export function gemeindeArsFuerRegel(regionArs: string): string {
  return regionArs.length === 5 ? `${regionArs}0000000` : regionArs;
}

function ausRegel(r: RegionalRegel | Bundesregel, praefixe: readonly string[]): RegelStatisch {
  const konflikt = r.hinweis !== undefined && KONFLIKT.test(r.hinweis) ? r.hinweis : undefined;
  return {
    id: r.id,
    thema: r.thema,
    arsPraefixe: praefixe,
    wert: r.wert,
    einheit: r.einheit,
    gueltigAb: monatAb(r.gueltigAb),
    ...(r.gueltigBis !== undefined ? { gueltigBis: monatBisExklusiv(r.gueltigBis) } : {}),
    prio: 0,
    quelle: r.rechtsgrundlage,
    status: statusAusDaten(r.status),
    stand: r.stand,
    ...(konflikt !== undefined ? { konflikt } : {}),
  };
}

export function regionaleRegelnAusDaten(liste: readonly RegionalRegel[] = regionaleRegeln): RegelStatisch[] {
  return liste.map((r) => ausRegel(r, arsPraefixe(r.gebiete.map((g) => g.ars))));
}

export function bundesregelnAusDaten(liste: readonly Bundesregel[] = bundesregeln): RegelStatisch[] {
  return liste.map((r) => ausRegel(r, ['']));
}
