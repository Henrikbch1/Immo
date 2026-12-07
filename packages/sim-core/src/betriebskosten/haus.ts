/**
 * Betriebskosten eines Mehrfamilienhauses im Alleineigentum (02 §2.10, Z14). Es gibt keine WEG, kein Hausgeld und keine
 * Rücklage der Gemeinschaft: du trägst die Kosten des Hauses selbst. A03 bucht je Monat die laufenden Kosten des Hauses,
 * nach Wohnfläche auf die Einheiten verteilt, mit denselben Buchungsarten und BetrKV-Nummern wie das Hausgeld einer ETW.
 * Dadurch liest die Nebenkostenabrechnung (`jahresKosten`) je Einheit dieselben Zeilen, und der Leerstand einer Einheit
 * bleibt beim Eigentümer (INV-36). Die Hauspolice (Nr. 13) bucht die Versicherungs-Engine, nicht diese Funktion.
 * Die Rücklage hältst du selbst auf dem Girokonto; es gibt keine Zuführung.
 */
import type { Angebot } from '../angebote/typen.ts';
import { nachFlaeche, objektArt } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import type { Cents } from '../kern/geld.ts';
import { hausgeldPositionen } from '../weg/hausgeld.ts';
import type { SchrittKontext } from '../zeit/engine.ts';
import { BETRKV_KATALOG } from './katalog.ts';
import type { KostenArt } from './typen.ts';

/** Positionen der Hauskosten je Monat: wie die der Wohnung ohne Rücklage, Versammlung und Versicherung (Hauspolice). */
export function hausKostenPositionen(hausKostenCent: Cents): Array<{ art: KostenArt; cent: number }> {
  const roh = hausgeldPositionen(hausKostenCent);
  const verwaltung = roh.find((p) => p.art === 'VERWALTUNG');
  return roh
    .filter((p) => p.art !== 'RUECKLAGE' && p.art !== 'VERSICHERUNG')
    .map((p) =>
      p.art === 'VERWALTUNG'
        ? {
            art: p.art,
            cent: (verwaltung?.cent ?? 0) + (roh.find((x) => x.art === 'VERSAMMLUNG')?.cent ?? 0),
          }
        : p,
    )
    .filter((p) => p.art !== 'VERSAMMLUNG');
}

/** A03: laufende Kosten des Hauses je Einheit (nur Objekte der Art MFH, ab Nutzen-Lasten-Wechsel). */
export function hausBetriebA03(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    if (objektArt(o) !== 'MFH' || monat < o.nlw) continue;
    const a = s.angebote[o.angebotId] as Angebot | undefined;
    if (!a) continue;
    let nicht = 0;
    const umlagef: Array<{ nr: number; cent: number }> = [];
    for (const p of hausKostenPositionen(a.wahr.hausgeldCent)) {
      const k = BETRKV_KATALOG[p.art];
      if (k.umlagefaehig && k.nr !== null) umlagef.push({ nr: k.nr, cent: p.cent });
      else nicht += p.cent;
    }
    const bezug = { objektId: o.id, ursache: { typ: 'SCHRITT', id: 'A03' } as const };
    for (const z of umlagef) {
      for (const t of nachFlaeche(s, o.id, z.cent)) {
        if (t.cent !== 0) {
          ctx.buche({
            art: 'HAUSGELD_UMLAGEF',
            betragCent: -t.cent,
            betrkvNr: z.nr,
            einheitId: t.einheitId,
            ...bezug,
          });
        }
      }
    }
    for (const t of nachFlaeche(s, o.id, nicht)) {
      if (t.cent !== 0) {
        ctx.buche({ art: 'HAUSGELD_NICHT_UMLAGEF', betragCent: -t.cent, einheitId: t.einheitId, ...bezug });
      }
    }
  }
}
