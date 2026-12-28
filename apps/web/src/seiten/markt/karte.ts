/** Was die Karte im Markt färbt: Zahl der Angebote, Preis je m² oder Bruttorendite (ZP). Reine Aufbereitung, ohne React. */
import { formatProzentAusBp } from '@immo/ui';
import { euro } from '../../spiel/texte.ts';
import type { RegionZeile } from '../marktanalyse/ansicht.ts';
import { anzahlKlasse, klassenSpanne } from './ansicht.ts';

export type KartenWert = 'anzahl' | 'preis' | 'rendite';
export type Klasse = 0 | 1 | 2 | 3 | 4 | 5;

export const KARTEN_WERTE: readonly { id: KartenWert; name: string; legende: string; spalte: string }[] = [
  { id: 'anzahl', name: 'Angebote', legende: 'Aktive Angebote je Region', spalte: 'Angebote' },
  { id: 'preis', name: 'Preis', legende: 'Preis je m², mittlere Wohnung', spalte: 'Preis je m²' },
  { id: 'rendite', name: 'Rendite', legende: 'Bruttorendite, mittlere Wohnung', spalte: 'Rendite' },
];

/** Feste Grenzen (Status DESIGN) wie bei Dichte und Miete, damit eine Farbe über die Spielmonate dasselbe heißt. */
export const PREIS_GRENZEN = [150_000, 250_000, 350_000, 500_000] as const; // DESIGN, Cent je m²
export const RENDITE_GRENZEN = [400, 450, 500, 600] as const; // DESIGN, Basispunkte

const nachGrenzen = (w: number, grenzen: readonly number[]): Klasse =>
  (1 + grenzen.filter((g) => w >= g).length) as Klasse;

const preisText = (cent: number) => euro(cent, true);
const renditeText = (bp: number) => formatProzentAusBp(bp, 1);

export interface KartenZelle {
  /** 0: kein Wert. */
  klasse: Klasse;
  /** Kurz für die Tabelle. */
  text: string;
  /** Ganz für die Fahne der Karte. */
  lang: string;
}

export function kartenZelle(art: KartenWert, z: RegionZeile, maximum: number): KartenZelle {
  if (art === 'anzahl')
    return {
      klasse: anzahlKlasse(z.anzahl, maximum),
      text: String(z.anzahl),
      lang: z.anzahl === 1 ? '1 Angebot' : `${z.anzahl} Angebote`,
    };
  const w = art === 'preis' ? z.preisJeM2Cent : z.renditeBp;
  if (w === null) return { klasse: 0, text: 'zu wenige', lang: 'zu wenige Angebote' };
  return art === 'preis'
    ? { klasse: nachGrenzen(w, PREIS_GRENZEN), text: preisText(w), lang: `${preisText(w)} je m²` }
    : {
        klasse: nachGrenzen(w, RENDITE_GRENZEN),
        text: renditeText(w),
        lang: `${renditeText(w)} Bruttorendite`,
      };
}

/** Legende: Klassen 1 bis 5 in Worten; Klassen, die es nicht gibt, fehlen. */
export function legende(art: KartenWert, maximum: number): { klasse: 1 | 2 | 3 | 4 | 5; text: string }[] {
  const klassen = [1, 2, 3, 4, 5] as const;
  if (art === 'anzahl') {
    if (maximum <= 0) return [];
    return klassen.flatMap((klasse) => {
      const [von, bis] = klassenSpanne(klasse, maximum);
      return von === 0 ? [] : [{ klasse, text: von === bis ? `${von}` : `${von} bis ${bis}` }];
    });
  }
  const [grenzen, f] =
    art === 'preis' ? ([PREIS_GRENZEN, preisText] as const) : ([RENDITE_GRENZEN, renditeText] as const);
  return klassen.map((klasse) => {
    const [von, bis] = [grenzen[klasse - 2], grenzen[klasse - 1]];
    const text =
      von === undefined
        ? `unter ${f(bis as number)}`
        : bis === undefined
          ? `ab ${f(von)}`
          : `${f(von)} bis unter ${f(bis)}`;
    return { klasse, text };
  });
}
