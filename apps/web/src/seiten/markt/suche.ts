/** Suchparameter der Marktseite. Eigene Datei, damit der Router sie lädt, ohne Rechenkern und Texte mitzunehmen (P-03). */
import type { Objektart, Plattform, WeltLand } from '@immo/sim-core';

export const SORTIERUNGEN = [
  'neu',
  'preis',
  'preisM2',
  'rendite',
  'ueberschuss',
  'abstand',
  'mieteAbstand',
  'dauer',
] as const;
export type MarktSortierung = (typeof SORTIERUNGEN)[number];

/** Suchparameter der Marktseite; fehlt ein Wert, gilt die Vorgabe (Sortierung `neu`, eigene Region, sonst keine Filter). */
export interface MarktSuche {
  /** Id einer Referenzregion, z. B. `R03`, ein Land, z. B. `land-BY`, oder `alle`. Ohne Angabe gilt deine eigene Region (`mitRegion`). */
  region?: string | undefined;
  sort?: MarktSortierung | undefined;
  /** Höchstpreis in ganzen Euro. */
  preisMax?: number | undefined;
  nurNeu?: true | undefined;
  /** Nur Angebote, die zu einer gültigen Finanzierungsbestätigung passen (Z24). */
  bestaetigt?: true | undefined;
  /** Objektart: Wohnungen oder Mehrfamilienhäuser; ohne Angabe beide. */
  art?: Objektart | undefined;
  /** Nur, was diese Plattform zeigt, mit ihrem Datum und ihrem Preis (ZP). Ohne Angabe alle zusammen, jedes Objekt einmal. */
  plattform?: Plattform | undefined;
  /** Nur Angebote, deren Preis schon gesenkt wurde. */
  gesenkt?: true | undefined;
  /** Nur Angebote, die seit mindestens `LANGE_AB` Monaten am Markt sind. */
  lange?: true | undefined;
  /** Mindest-Bruttorendite in Basispunkten, eine der Stufen `RENDITE_STUFEN`. */
  renditeMin?: number | undefined;
  /** Nur Angebote, die mit deinen Annahmen jeden Monat nichts kosten. */
  traegt?: true | undefined;
}

/** Ab so vielen Monaten gilt ein Angebot als lange am Markt: Dann fällt im Spiel meist auch der Preis das erste Mal. */
export const LANGE_AB = 3;
export const RENDITE_STUFEN = [300, 400, 500, 600] as const;
/** Eigene Liste statt `PLATTFORMEN` aus dem Kern: Diese Datei lädt der Router, ohne den Kern mitzunehmen (P-03). */
export const PLATTFORM_WERTE: readonly Plattform[] = [
  'KLINGELSCHILD',
  'SCHWARZES_BRETT',
  'REGIONALZEITUNG',
  'MAKLERSEITE',
];

export const PREIS_MAX_GRENZE = 100_000_000;

export const ALLE_REGIONEN = 'alle';

const LAND_VOR = 'land-';
/** Suchwert für ein ganzes Bundesland (ZL). */
export const landSuche = (land: WeltLand): string => `${LAND_VOR}${land}`;

/** Das Land hinter einem Suchwert, `null` bei einer einzelnen Region. */
export function landAusSuche(region: string | undefined): string | null {
  const m = /^land-([A-Z]{2,3})$/.exec(region ?? '');
  return m?.[1] ?? null;
}

/** Liest Suchparameter tolerant: Unbrauchbares fällt weg, statt die Seite zu brechen (Deep-Link, AK-S11-2). */
export function marktSucheAus(roh: Record<string, unknown>): MarktSuche {
  const suche: MarktSuche = {};
  if (
    typeof roh.region === 'string' &&
    (roh.region === ALLE_REGIONEN || landAusSuche(roh.region) || /^R\d{2,3}$/.test(roh.region))
  )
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
  const plattform = PLATTFORM_WERTE.find((p) => p === roh.plattform);
  if (plattform) suche.plattform = plattform;
  if (roh.gesenkt === true || roh.gesenkt === 'true') suche.gesenkt = true;
  if (roh.lange === true || roh.lange === 'true') suche.lange = true;
  const rendite = RENDITE_STUFEN.find((r) => r === Number(roh.renditeMin));
  if (rendite) suche.renditeMin = rendite;
  if (roh.traegt === true || roh.traegt === 'true') suche.traegt = true;
  return suche;
}
