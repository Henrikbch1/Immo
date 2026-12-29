/**
 * Preisvergleich mit ähnlichen Angeboten (Sprint ZP). Rechnet nur mit Exposé-Angaben der Marktliste. Verglichen wird der Median:
 * Ein einzelnes sehr teures Angebot verschiebt ihn nicht.
 */
import type { MarktZeile } from './ansicht.ts';

/** So viele andere Angebote braucht es mindestens für eine Aussage. */
export const VERGLEICH_MINDESTENS = 5;
/** „Ähnlich groß“ heißt: Fläche bis zu so viel kleiner oder größer. */
export const FLAECHE_SPANNE = 0.3;

export interface Vergleich {
  /** Ähnliche Größe in der Region oder, wenn das zu wenige sind, alle derselben Art dort. */
  umfang: 'AEHNLICH' | 'REGION';
  /** Andere Angebote, das eigene zählt nicht mit. */
  andere: readonly MarktZeile[];
  medianJeM2Cent: number;
  /** Abstand des eigenen Preises je m² zum Median in Basispunkten, negativ = günstiger. */
  abstandBp: number;
  /** Median der Bruttorendite vermieteter Angebote, `null` bei weniger als fünf. */
  medianRenditeBp: number | null;
}

export function median(werte: readonly number[]): number {
  if (werte.length === 0) return 0;
  const s = [...werte].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/** Vergleich eines Angebots mit den anderen seiner Region; `null`, wenn es zu wenige gibt. `gruppe` ist der Markt der Region. */
export function vergleiche(z: MarktZeile, gruppe: readonly MarktZeile[]): Vergleich | null {
  const art = gruppe.filter((x) => x.id !== z.id && x.regionId === z.regionId && x.art === z.art);
  const aehnlich = art.filter(
    (x) =>
      x.flaecheM2 >= z.flaecheM2 * (1 - FLAECHE_SPANNE) && x.flaecheM2 <= z.flaecheM2 * (1 + FLAECHE_SPANNE),
  );
  const genug = aehnlich.length >= VERGLEICH_MINDESTENS;
  const andere = genug ? aehnlich : art;
  if (andere.length < VERGLEICH_MINDESTENS || z.preisJeM2Cent <= 0) return null;
  const medianJeM2Cent = Math.round(median(andere.map((x) => x.preisJeM2Cent)));
  const renditen = andere.filter((x) => x.bruttorenditeBp > 0).map((x) => x.bruttorenditeBp);
  return {
    umfang: genug ? 'AEHNLICH' : 'REGION',
    andere,
    medianJeM2Cent,
    abstandBp: Math.round(((z.preisJeM2Cent - medianJeM2Cent) * 10_000) / medianJeM2Cent),
    medianRenditeBp: renditen.length >= VERGLEICH_MINDESTENS ? Math.round(median(renditen)) : null,
  };
}

/** Abstände aller Angebote auf einmal für die Liste: je Id der Abstand zum Median oder `null`. */
export function abstaende(alle: readonly MarktZeile[]): Map<string, number | null> {
  const je = new Map<string, MarktZeile[]>();
  for (const z of alle) {
    const k = `${z.regionId}|${z.art}`;
    const g = je.get(k);
    if (g) g.push(z);
    else je.set(k, [z]);
  }
  const m = new Map<string, number | null>();
  for (const g of je.values()) for (const z of g) m.set(z.id, vergleiche(z, g)?.abstandBp ?? null);
  return m;
}
