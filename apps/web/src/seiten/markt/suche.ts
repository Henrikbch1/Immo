/** Suchparameter der Marktseite. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
import type { Objektart } from '@immo/sim-core';

export const SORTIERUNGEN = ['neu', 'preis', 'preisM2', 'rendite'] as const;
export type MarktSortierung = (typeof SORTIERUNGEN)[number];

/** Suchparameter der Marktseite; fehlt ein Wert, gilt die Vorgabe (Sortierung `neu`, eigene Region, sonst keine Filter). */
export interface MarktSuche {
  /** Id einer Referenzregion, z. B. `R03`, oder `alle`. Ohne Angabe gilt deine eigene Region (`mitRegion`). */
  region?: string | undefined;
  sort?: MarktSortierung | undefined;
  /** Höchstpreis in ganzen Euro. */
  preisMax?: number | undefined;
  nurNeu?: true | undefined;
  /** Nur Angebote, die zu einer gültigen Finanzierungsbestätigung passen (Z24). */
  bestaetigt?: true | undefined;
  /** Objektart: Wohnungen oder Mehrfamilienhäuser; ohne Angabe beide. */
  art?: Objektart | undefined;
}

export const PREIS_MAX_GRENZE = 100_000_000;

export const ALLE_REGIONEN = 'alle';

/** Liest Suchparameter tolerant: Unbrauchbares fällt weg, statt die Seite zu brechen (Deep-Link, AK-S11-2). */
export function marktSucheAus(roh: Record<string, unknown>): MarktSuche {
  const suche: MarktSuche = {};
  if (typeof roh.region === 'string' && (roh.region === ALLE_REGIONEN || /^R\d{2,3}$/.test(roh.region)))
    suche.region = roh.region;
  const sort = SORTIERUNGEN.find((s) => s === roh.sort);
  if (sort && sort !== 'neu') suche.sort = sort;
  const preis = typeof roh.preisMax === 'string' ? Number(roh.preisMax) : roh.preisMax;
  if (typeof preis === 'number' && Number.isSafeInteger(preis) && preis > 0 && preis <= PREIS_MAX_GRENZE) {
    suche.preisMax = preis;
  }
  if (roh.nurNeu === true || roh.nurNeu === 'true') suche.nurNeu = true;
  if (roh.bestaetigt === true || roh.bestaetigt === 'true') suche.bestaetigt = true;
  if (roh.art === 'ETW' || roh.art === 'MFH') suche.art = roh.art;
  return suche;
}
