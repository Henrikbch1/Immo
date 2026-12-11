/**
 * Lesesichten auf den Bestand (Z14): Objektart und die Einheiten eines Objekts. Alles, was früher „eine Einheit je
 * Objekt“ (`E<n>` zu `O<n>`) annahm, geht über `einheitenVon`.
 */
import type { Einheit } from '../vermietung/typen.ts';
import type { Objekt, Objektart } from './typen.ts';

/**
 * Nächste freie Nummer für Ids der Form `<Präfix><n>`: höchste vergebene Nummer plus eins. Ids werden nie wiederverwendet, auch
 * nach einem Verkauf nicht (Z16): ein Zählen der vorhandenen Einträge würde eine Id doppelt vergeben, sobald ein Objekt und
 * seine Verträge den Bestand verlassen haben.
 */
export function naechsteNr(praefix: string, ids: Iterable<string>): number {
  let hoechste = 0;
  for (const id of ids) {
    if (!id.startsWith(praefix)) continue;
    const n = Number(id.slice(praefix.length));
    if (Number.isInteger(n) && n > hoechste) hoechste = n;
  }
  return hoechste + 1;
}

type MitEinheiten = { einheiten: Readonly<Record<string, Einheit>> };

export function objektArt(o: Pick<Objekt, 'art'>): Objektart {
  return o.art ?? 'ETW';
}

/** Alleineigentum: kein WEG-Rahmen, die Verwaltung liegt direkt beim Eigentümer (nur MFH). */
export function istAlleineigentum(o: Pick<Objekt, 'art'>): boolean {
  return objektArt(o) === 'MFH';
}

/** Einheit zum Objekt: ETW `O3` → `E3`; MFH `O3` → `E3-1`, `E3-2`, … (`mfhEinheitId`). */
export function etwEinheitId(objektId: string): string {
  return `E${objektId.slice(1)}`;
}

export function mfhEinheitId(objektId: string, nr: number): string {
  return `E${objektId.slice(1)}-${nr}`;
}

/** Einheiten eines Objekts, nach Id sortiert (Nummern numerisch). */
export function einheitenVon(s: MitEinheiten, objektId: string): readonly Einheit[] {
  const liste = Object.keys(s.einheiten)
    .map((id) => s.einheiten[id] as Einheit)
    .filter((e) => e.objektId === objektId);
  return liste.sort((a, b) => {
    const na = Number(a.id.split('-')[1] ?? 0);
    const nb = Number(b.id.split('-')[1] ?? 0);
    return na - nb || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
}

/** Gesamtfläche aller Einheiten des Objekts (m² × 100). */
export function gesamtflaecheM2x100(s: MitEinheiten, objektId: string): number {
  return einheitenVon(s, objektId).reduce((a, e) => a + e.flaecheM2x100, 0);
}

/**
 * Betrag nach Wohnfläche auf die Einheiten des Objekts verteilen; die Summe bleibt exakt (größter Rest zuerst).
 * Bei einer ETW geht alles auf die eine Einheit.
 */
export function nachFlaeche(
  s: MitEinheiten,
  objektId: string,
  betragCent: number,
): Array<{ einheitId: string; cent: number }> {
  const liste = einheitenVon(s, objektId);
  if (liste.length === 0) return [];
  if (liste.length === 1) return [{ einheitId: (liste[0] as Einheit).id, cent: betragCent }];
  const gewichte = liste.map((e) => e.flaecheM2x100);
  const gesamt = gewichte.reduce((a, b) => a + b, 0);
  const vorz = betragCent < 0 ? -1 : 1;
  const x = Math.abs(betragCent);
  const roh = gewichte.map((g) => (x * g) / gesamt);
  const teile = roh.map((r) => Math.floor(r));
  let rest = x - teile.reduce((a, b) => a + b, 0);
  const reihe = roh
    .map((r, i) => ({ i, rest: r - Math.floor(r) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of reihe) {
    if (rest <= 0) break;
    teile[i] = (teile[i] as number) + 1;
    rest -= 1;
  }
  return liste.map((e, i) => ({ einheitId: e.id, cent: vorz * (teile[i] as number) }));
}

/** Erste Einheit des Objekts (Bezug für Buchungen auf Objektebene). */
export function ersteEinheitId(s: MitEinheiten, objektId: string): string {
  return einheitenVon(s, objektId)[0]?.id ?? etwEinheitId(objektId);
}
