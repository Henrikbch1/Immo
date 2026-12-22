/**
 * Marktliste (S-11, rein): Zeilen aus der Spielersicht, Filter, Sortierung, Leerzustand. Alle Kennzahlen hier
 * rechnen mit den Angaben im Exposé (Bierdeckel), nicht mit der Wahrheit; geprüfte Werte kommen im Exposé (T7).
 */
import {
  type AngebotSicht,
  type Hilfestufe,
  type KontaktRolle,
  type Objektart,
  pw,
  roundHalfAwayFromZero,
  teileKontaktId,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';

export const SORTIERUNGEN = ['neu', 'preis', 'preisM2', 'rendite'] as const;
export type MarktSortierung = (typeof SORTIERUNGEN)[number];

export const SORT_TEXT: Readonly<Record<MarktSortierung, string>> = {
  neu: 'Neueste zuerst',
  preis: 'Preis aufsteigend',
  preisM2: 'Preis je m² aufsteigend',
  rendite: 'Bruttorendite absteigend',
};

/** Suchparameter der Marktseite; fehlt ein Wert, gilt die Vorgabe (Sortierung `neu`, eigene Region, sonst keine Filter). */
export interface MarktSuche {
  /** Id einer Referenzregion, z. B. `R03`, oder `alle`. Ohne Angabe gilt deine eigene Region (`mitRegion`). */
  region?: string | undefined;
  sort?: MarktSortierung | undefined;
  /** Höchstpreis in ganzen Euro. */
  preisMax?: number | undefined;
  nurNeu?: true | undefined;
  /** Objektart: Wohnungen oder Mehrfamilienhäuser; ohne Angabe beide. */
  art?: Objektart | undefined;
}

export const PREIS_MAX_GRENZE = 100_000_000;
export const ALLE_REGIONEN = 'alle';

/**
 * Suche mit entschiedener Region: ohne Angabe die Region des Spielers, wenn es dort Angebote gibt, sonst alle. So beginnt der
 * Markt mit rund 30 Angeboten vor der Haustür statt mit mehreren Hundert aus ganz Deutschland (U-04).
 */
export function mitRegion(suche: MarktSuche, eigene: string, anzahlEigene: number): MarktSuche {
  if (suche.region === ALLE_REGIONEN) return { ...suche, region: undefined };
  if (suche.region !== undefined || anzahlEigene === 0) return suche;
  return { ...suche, region: eigene };
}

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
  if (roh.art === 'ETW' || roh.art === 'MFH') suche.art = roh.art;
  return suche;
}

export const KANAL_TEXT = {
  PORTAL: 'Online-Portal',
  MAKLER: 'Makler',
  OFFMARKET: 'Ohne öffentliches Inserat',
} as const;

/** Rolle des Kontakts, der dir das Angebot genannt hat; null bei allem, was im offenen Markt steht. */
export function kontaktRolle(a: Pick<AngebotSicht, 'kontaktId'>): KontaktRolle | null {
  return a.kontaktId === undefined ? null : (teileKontaktId(a.kontaktId)?.rolle ?? null);
}

/** Weg, auf dem du das Angebot gefunden hast, für die Liste. */
export function wegText(kanal: AngebotSicht['kanal'], rolle: KontaktRolle | null): string {
  if (rolle === 'MAKLER') return 'Über deinen Makler, ohne Inserat';
  if (rolle === 'BANKBERATER') return 'Über deinen Bankberater, ohne Inserat';
  return KANAL_TEXT[kanal];
}

/** Wer anbietet und ob für dich Maklerprovision anfällt (Kaufnebenkosten, `knk.makler.kaeuferSatz`). */
export function anbieterText(
  kanal: AngebotSicht['kanal'],
  preisCent: number,
  art: Objektart = 'ETW',
  rolle: KontaktRolle | null = null,
): string {
  const objekt = art === 'MFH' ? 'das Haus' : 'die Wohnung';
  if (kanal === 'MAKLER' || rolle === 'MAKLER') {
    const satz = pw(art === 'MFH' ? 'knk.makler.kaeuferSatzMfh' : 'knk.makler.kaeuferSatz');
    const betrag = formatEuro(roundHalfAwayFromZero((preisCent * satz) / 10_000), { ganz: true });
    const halbteilung =
      art === 'MFH'
        ? ' Beim Mehrfamilienhaus gibt es keine gesetzliche Halbteilung, der Satz ist frei verhandelbar. Im Spiel trägst du ihn allein.'
        : '';
    const wer =
      rolle === 'MAKLER'
        ? `Dein Makler bietet dir ${objekt} an, bevor ${art === 'MFH' ? 'es' : 'sie'} inseriert wird.`
        : `Ein Makler bietet ${objekt} an.`;
    return `${wer} Du zahlst ihm ${formatProzentAusBp(satz)} vom Kaufpreis, beim Angebotspreis etwa ${betrag}. Die Provision gehört zu deinen Kaufnebenkosten.${halbteilung}`;
  }
  if (kanal === 'OFFMARKET') {
    const tipp = rolle === 'BANKBERATER' ? 'Den Hinweis hast du von deinem Bankberater. ' : '';
    return `${tipp}${art === 'MFH' ? 'Das Haus ist' : 'Die Wohnung ist'} nicht öffentlich inseriert, du kaufst direkt vom Eigentümer. Für dich fällt keine Maklerprovision an.`;
  }
  return `Der Eigentümer bietet ${objekt} selbst über ein Online-Portal an. Für dich fällt keine Maklerprovision an.`;
}

export interface MarktZeile {
  id: string;
  regionId: string;
  regionName: string;
  kanal: AngebotSicht['kanal'];
  /** Kontakt, der dir das Angebot genannt hat. */
  kontakt: KontaktRolle | null;
  titel: string;
  art: Objektart;
  /** Einheiten des Hauses (bei einer Wohnung 1). */
  einheiten: number;
  baujahr: number;
  flaecheM2: number;
  preisCent: number;
  /** Preis je m² laut Exposé, Cent. */
  preisJeM2Cent: number;
  /** Ist-Miete laut Exposé, Cent je Monat. */
  istMieteCent: number;
  /** Bruttomietrendite laut Exposé in Basispunkten (0, wenn keine Miete oder kein Preis). */
  bruttorenditeBp: number;
  /** Kaufpreisfaktor mal 100 (Preis geteilt durch Jahresmiete), 0 ohne Miete. */
  faktorX100: number;
  alterMonate: number;
  preisgesenkt: boolean;
}

/** Zeile aus einer Spielersicht; Zahlen nur aus dem Exposé. Gerundet wird hier für die Anzeige. */
export function zeileAus(a: AngebotSicht, regionName: string): MarktZeile {
  const flaecheX100 = a.expose.flaecheM2x100;
  const jahresMiete = a.expose.istMieteCent * 12;
  return {
    id: a.id,
    regionId: a.regionId,
    regionName,
    kanal: a.kanal,
    kontakt: kontaktRolle(a),
    titel: titelAus(a, flaecheX100),
    art: a.objektart,
    einheiten: a.einheiten?.length ?? 1,
    baujahr: a.expose.baujahr,
    flaecheM2: flaecheX100 / 100,
    preisCent: a.preisCent,
    preisJeM2Cent: flaecheX100 > 0 ? Math.round((a.preisCent * 100) / flaecheX100) : 0,
    istMieteCent: a.expose.istMieteCent,
    bruttorenditeBp: a.preisCent > 0 ? Math.round((jahresMiete * 10_000) / a.preisCent) : 0,
    faktorX100: jahresMiete > 0 ? Math.round((a.preisCent * 100) / jahresMiete) : 0,
    alterMonate: a.alterMonate,
    preisgesenkt: a.preisschritt > 0,
  };
}

function titelAus(a: AngebotSicht, flaecheX100: number): string {
  if (a.objektart !== 'MFH') return `Eigentumswohnung, ${formatFlaeche(flaecheX100)}`;
  const n = a.einheiten?.length ?? 0;
  return `Mehrfamilienhaus, ${n} ${n === 1 ? 'Einheit' : 'Einheiten'}, ${formatFlaeche(flaecheX100)}`;
}

function formatFlaeche(x100: number): string {
  const m2 = x100 / 100;
  const text = Number.isInteger(m2) ? String(m2) : m2.toFixed(1).replace('.', ',');
  return `${text} m²`;
}

export function filtere(zeilen: readonly MarktZeile[], suche: MarktSuche): MarktZeile[] {
  return zeilen.filter(
    (z) =>
      (suche.region === undefined || z.regionId === suche.region) &&
      (suche.art === undefined || z.art === suche.art) &&
      (suche.preisMax === undefined || z.preisCent <= suche.preisMax * 100) &&
      (!suche.nurNeu || z.alterMonate === 0),
  );
}

/** Stabil: bei Gleichstand entscheidet die Id (Reihenfolge in der Liste ändert sich nicht zufällig). */
export function sortiere(zeilen: readonly MarktZeile[], sort: MarktSortierung = 'neu'): MarktZeile[] {
  const schluessel: Record<MarktSortierung, (a: MarktZeile, b: MarktZeile) => number> = {
    neu: (a, b) => a.alterMonate - b.alterMonate,
    preis: (a, b) => a.preisCent - b.preisCent,
    preisM2: (a, b) => a.preisJeM2Cent - b.preisJeM2Cent,
    rendite: (a, b) => b.bruttorenditeBp - a.bruttorenditeBp,
  };
  const vergleich = schluessel[sort];
  return [...zeilen].sort((a, b) => vergleich(a, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Liste für die Anzeige: erst filtern, dann sortieren. */
export function marktListe(alle: readonly MarktZeile[], suche: MarktSuche): MarktZeile[] {
  return sortiere(filtere(alle, suche), suche.sort ?? 'neu');
}

export function hatFilter(suche: MarktSuche): boolean {
  return (
    suche.region !== undefined ||
    suche.preisMax !== undefined ||
    suche.nurNeu === true ||
    suche.art !== undefined
  );
}

export type MarktLeer = { art: 'keinMarkt' } | { art: 'gefiltert'; hinweis: string } | { art: 'liste' };

/** Leerzustand: noch keine Angebote im Spiel oder Filter, die alles ausschließen (mit Hinweis, was am meisten ausschließt). */
export function leerZustand(alle: readonly MarktZeile[], suche: MarktSuche): MarktLeer {
  if (alle.length === 0) return { art: 'keinMarkt' };
  if (filtere(alle, suche).length > 0) return { art: 'liste' };
  const ohne: { text: string; suche: MarktSuche }[] = [];
  if (suche.region !== undefined)
    ohne.push({ text: 'die gewählte Region', suche: { ...suche, region: undefined } });
  if (suche.preisMax !== undefined)
    ohne.push({ text: 'der Höchstpreis', suche: { ...suche, preisMax: undefined } });
  if (suche.art !== undefined) ohne.push({ text: 'die Objektart', suche: { ...suche, art: undefined } });
  if (suche.nurNeu) ohne.push({ text: 'die Auswahl „nur neue“', suche: { ...suche, nurNeu: undefined } });
  const beste = ohne.map((o) => ({ ...o, n: filtere(alle, o.suche).length })).sort((a, b) => b.n - a.n)[0];
  const hinweis =
    beste && beste.n > 0
      ? `Am meisten schließt ${beste.text} aus. Ohne sie wären es ${beste.n} ${beste.n === 1 ? 'Angebot' : 'Angebote'}.`
      : 'Lockere die Filter oder spule einen Monat vor, dann kommen neue Angebote.';
  return { art: 'gefiltert', hinweis };
}

/** Text zum Alter, ohne Countdown: „neu in diesem Monat“, „seit 3 Monaten“. */
export function alterText(monate: number): string {
  if (monate <= 0) return 'Neu in diesem Monat';
  return monate === 1 ? 'Seit einem Monat' : `Seit ${monate} Monaten`;
}

/** Hinweis zur Datengrundlage der Bierdeckel-Zahlen, je Hilfestufe (03 §0.5): Stufe 3 knapper. */
export function bierdeckelHinweis(stufe: Hilfestufe): string {
  return stufe === 3 ? 'laut Exposé' : 'nach Angaben im Exposé';
}

/** Zeigt die Liste den ausführlichen Erklärabsatz über der Liste (Stufe 1 und 2)? */
export function zeigeErklaerung(stufe: Hilfestufe): boolean {
  return stufe !== 3;
}

/**
 * Klasse 1 bis 5 für die Kartenfarbe aus der Anzahl (0 ergibt 0): gleich breite Klassen bis zum Höchstwert.
 * Ganzzahlig, damit die Legende und die Karte dieselben Grenzen nutzen.
 */
export function anzahlKlasse(anzahl: number, maximum: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (anzahl <= 0 || maximum <= 0) return 0;
  const k = 1 + Math.floor(((anzahl - 1) * 5) / maximum);
  return Math.min(5, k) as 1 | 2 | 3 | 4 | 5;
}

/** Untere und obere Grenze (Anzahl) einer Klasse 1 bis 5 für die Legende. */
export function klassenSpanne(klasse: 1 | 2 | 3 | 4 | 5, maximum: number): [number, number] {
  let von = 0;
  let bis = 0;
  for (let n = 1; n <= maximum; n++) {
    if (anzahlKlasse(n, maximum) === klasse) {
      if (von === 0) von = n;
      bis = n;
    }
  }
  return [von, bis];
}
