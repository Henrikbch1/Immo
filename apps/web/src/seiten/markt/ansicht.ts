/**
 * Marktliste (S-11, rein): Zeilen aus der Spielersicht, Filter, Sortierung, Leerzustand. Alle Kennzahlen hier
 * rechnen mit den Angaben im Exposé (Bierdeckel), nicht mit der Wahrheit; geprüfte Werte kommen im Exposé (T7).
 */
import {
  type AngebotSicht,
  type Hilfestufe,
  type Inserat,
  type KontaktRolle,
  type Objektart,
  pw,
  type RegionStatisch,
  roundHalfAwayFromZero,
  teileKontaktId,
  type WeltLand,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { flaeche } from '../../spiel/texte.ts';

import { mieteJeM2 } from './mietvergleich.ts';
import { PLATTFORM_NAME, senkungBp } from './plattformen.ts';
import { ALLE_REGIONEN, LANGE_AB, landAusSuche, type MarktSortierung, type MarktSuche } from './suche.ts';
import { OHNE_UEBERSCHUSS, type Ueberschuss } from './ueberschuss.ts';
import { abstaende } from './vergleichspreis.ts';

export {
  ALLE_REGIONEN,
  LANGE_AB,
  landAusSuche,
  landSuche,
  type MarktSortierung,
  type MarktSuche,
  marktSucheAus,
  PLATTFORM_WERTE,
  PREIS_MAX_GRENZE,
  RENDITE_STUFEN,
  SORTIERUNGEN,
} from './suche.ts';

export const SORT_TEXT: Readonly<Record<MarktSortierung, string>> = {
  neu: 'Neueste zuerst',
  preis: 'Preis aufsteigend',
  preisM2: 'Preis je m² aufsteigend',
  rendite: 'Bruttorendite absteigend',
  ueberschuss: 'Überschuss absteigend',
  abstand: 'Günstig im Vergleich',
  mieteAbstand: 'Miete niedrig im Vergleich',
  dauer: 'Am längsten am Markt',
};

/**
 * Suche mit entschiedener Region: ohne Angabe die Region des Spielers, wenn es dort Angebote gibt, sonst alle. So beginnt der
 * Markt mit rund 30 Angeboten vor der Haustür statt mit mehreren Hundert aus ganz Deutschland (U-04).
 */
export function mitRegion(suche: MarktSuche, eigene: string, anzahlEigene: number): MarktSuche {
  if (suche.region === ALLE_REGIONEN) return { ...suche, region: undefined };
  if (suche.region !== undefined || anzahlEigene === 0) return suche;
  return { ...suche, region: eigene };
}

export const KANAL_TEXT = {
  PORTAL: 'Von privat',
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
  return `Der Eigentümer bietet ${objekt} selbst an. Für dich fällt keine Maklerprovision an.`;
}

export interface MarktZeile {
  id: string;
  regionId: string;
  regionName: string;
  land: WeltLand;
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
  /** Senkung seit dem ersten Preis in Basispunkten, 0 ohne Senkung oder ohne gespeicherten Verlauf. */
  senkungBp: number;
  /** Wo das Objekt steht (ZP), das älteste Inserat zuerst. */
  inserate: readonly Inserat[];
  /** Die Zeile zeigt, was eine einzelne Plattform nennt; dort kann Datum oder Preis abweichen. */
  plattform: Inserat['plattform'] | null;
  /** Preis je m² gegen die Mitte ähnlicher Angebote der Region in Basispunkten; `null` bei zu wenigen (`mitAbstand`). */
  abstandBp: number | null;
  /** Miete je m² der vermieteten Fläche laut Exposé, Cent; 0 ohne Miete. */
  mieteJeM2Cent: number;
  /** Miete je m² gegen das Übliche der Region in Basispunkten; `null` ohne Miete oder ohne Marktwert (`alleZeilen`). */
  mieteAbstandBp: number | null;
  /** Passt der Angebotspreis zu einer gültigen Finanzierungsbestätigung? `null`, wenn du keine hast. */
  bestaetigt: boolean | null;
}

/** Zeile aus einer Spielersicht; Zahlen nur aus dem Exposé. Gerundet wird hier für die Anzeige. */
export function zeileAus(
  a: AngebotSicht,
  region: Pick<RegionStatisch, 'name' | 'land'>,
  bestaetigt: boolean | null = null,
): MarktZeile {
  const flaecheX100 = a.expose.flaecheM2x100;
  const jahresMiete = a.expose.istMieteCent * 12;
  return {
    id: a.id,
    regionId: a.regionId,
    regionName: region.name,
    land: region.land,
    kanal: a.kanal,
    kontakt: kontaktRolle(a),
    titel: angebotTitel(a),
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
    senkungBp: senkungBp(a),
    inserate: a.inserate,
    plattform: null,
    abstandBp: null,
    mieteJeM2Cent: mieteJeM2(a.expose),
    mieteAbstandBp: null,
    bestaetigt,
  };
}

/** Ergänzt den Abstand zu ähnlichen Angeboten. Braucht den ganzen Markt, darum nicht in `zeileAus`. */
export function mitAbstand(zeilen: readonly MarktZeile[]): MarktZeile[] {
  const a = abstaende(zeilen);
  return zeilen.map((z) => ({ ...z, abstandBp: a.get(z.id) ?? null }));
}

/**
 * Die Zeile, wie eine Plattform sie zeigt: ihr Datum, ihr Preis. `null`, wenn das Objekt dort nicht steht. Der Vergleich mit
 * ähnlichen Angeboten bleibt beim heutigen Preis.
 */
export function aufPlattform(z: MarktZeile, plattform: Inserat['plattform']): MarktZeile | null {
  const i = z.inserate.find((x) => x.plattform === plattform);
  if (!i) return null;
  const beginn = z.inserate[0]?.seit ?? i.seit;
  const teil = i.preisCent / z.preisCent;
  return {
    ...z,
    plattform,
    alterMonate: z.alterMonate - (i.seit - beginn),
    preisCent: i.preisCent,
    preisJeM2Cent: Math.round(z.preisJeM2Cent * teil),
    bruttorenditeBp: Math.round(z.bruttorenditeBp / teil),
    faktorX100: Math.round(z.faktorX100 * teil),
  };
}

/** Titel eines Angebots aus dem Exposé: Art, Straße, Einheiten, Fläche. Der Ort steht daneben. */
export function angebotTitel(a: AngebotSicht): string {
  const flaecheX100 = a.expose.flaecheM2x100;
  if (a.objektart !== 'MFH') return `Wohnung ${a.strasse}, ${flaeche(flaecheX100)}`;
  const n = a.einheiten?.length ?? 0;
  return `Haus ${a.strasse}, ${n} ${n === 1 ? 'Einheit' : 'Einheiten'}, ${flaeche(flaecheX100)}`;
}

export function filtere(
  zeilen: readonly MarktZeile[],
  suche: MarktSuche,
  ueberschuss: Ueberschuss = OHNE_UEBERSCHUSS,
): MarktZeile[] {
  const land = landAusSuche(suche.region);
  const { plattform, renditeMin } = suche;
  const dort = plattform ? zeilen.flatMap((z) => aufPlattform(z, plattform) ?? []) : zeilen;
  return dort.filter(
    (z) =>
      (suche.region === undefined || z.regionId === suche.region || z.land === land) &&
      (suche.art === undefined || z.art === suche.art) &&
      (suche.preisMax === undefined || z.preisCent <= suche.preisMax * 100) &&
      (!suche.nurNeu || z.alterMonate === 0) &&
      (!suche.gesenkt || z.preisgesenkt) &&
      (!suche.lange || z.alterMonate >= LANGE_AB) &&
      (renditeMin === undefined || z.bruttorenditeBp >= renditeMin) &&
      (!suche.bestaetigt || z.bestaetigt === true) &&
      // Zuletzt, weil er als Einziger eine Rechnung kostet.
      (!suche.traegt || (ueberschuss(z.id) ?? -1) >= 0),
  );
}

/** Stabil: bei Gleichstand entscheidet die Id (Reihenfolge in der Liste ändert sich nicht zufällig). */
export function sortiere(
  zeilen: readonly MarktZeile[],
  sort: MarktSortierung = 'neu',
  ueberschuss: Ueberschuss = OHNE_UEBERSCHUSS,
): MarktZeile[] {
  const schluessel: Record<MarktSortierung, (a: MarktZeile, b: MarktZeile) => number> = {
    neu: (a, b) => a.alterMonate - b.alterMonate,
    preis: (a, b) => a.preisCent - b.preisCent,
    preisM2: (a, b) => a.preisJeM2Cent - b.preisJeM2Cent,
    rendite: (a, b) => b.bruttorenditeBp - a.bruttorenditeBp,
    // Ohne Miete ans Ende: Dort gibt es nichts zu rechnen.
    ueberschuss: (a, b) => (ueberschuss(b.id) ?? -1e12) - (ueberschuss(a.id) ?? -1e12),
    // Ohne Vergleich ans Ende: Darüber lässt sich nichts sagen.
    abstand: (a, b) => (a.abstandBp ?? 1e9) - (b.abstandBp ?? 1e9),
    mieteAbstand: (a, b) => (a.mieteAbstandBp ?? 1e9) - (b.mieteAbstandBp ?? 1e9),
    dauer: (a, b) => b.alterMonate - a.alterMonate,
  };
  const vergleich = schluessel[sort];
  return [...zeilen].sort((a, b) => vergleich(a, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Liste für die Anzeige: erst filtern, dann sortieren. */
export function marktListe(
  alle: readonly MarktZeile[],
  suche: MarktSuche,
  ueberschuss?: Ueberschuss,
): MarktZeile[] {
  return sortiere(filtere(alle, suche, ueberschuss), suche.sort ?? 'neu', ueberschuss);
}

export function hatFilter(suche: MarktSuche): boolean {
  return (
    suche.region !== undefined ||
    suche.preisMax !== undefined ||
    suche.nurNeu === true ||
    suche.bestaetigt === true ||
    suche.art !== undefined ||
    suche.plattform !== undefined ||
    suche.gesenkt === true ||
    suche.lange === true ||
    suche.renditeMin !== undefined ||
    suche.traegt === true
  );
}

export type MarktLeer = { art: 'keinMarkt' } | { art: 'gefiltert'; hinweis: string } | { art: 'liste' };

/** Leerzustand: noch keine Angebote im Spiel oder Filter, die alles ausschließen (mit Hinweis, was am meisten ausschließt). */
export function leerZustand(
  alle: readonly MarktZeile[],
  suche: MarktSuche,
  ueberschuss?: Ueberschuss,
): MarktLeer {
  if (alle.length === 0) return { art: 'keinMarkt' };
  if (filtere(alle, suche, ueberschuss).length > 0) return { art: 'liste' };
  const ohne: { text: string; suche: MarktSuche }[] = [];
  if (suche.region !== undefined)
    ohne.push({ text: 'die gewählte Region', suche: { ...suche, region: undefined } });
  if (suche.preisMax !== undefined)
    ohne.push({ text: 'der Höchstpreis', suche: { ...suche, preisMax: undefined } });
  if (suche.art !== undefined) ohne.push({ text: 'die Objektart', suche: { ...suche, art: undefined } });
  if (suche.nurNeu) ohne.push({ text: 'die Auswahl „nur neue“', suche: { ...suche, nurNeu: undefined } });
  if (suche.plattform)
    ohne.push({
      text: `die Plattform „${PLATTFORM_NAME[suche.plattform]}“`,
      suche: { ...suche, plattform: undefined },
    });
  if (suche.renditeMin !== undefined)
    ohne.push({ text: 'die Mindestrendite', suche: { ...suche, renditeMin: undefined } });
  if (suche.gesenkt)
    ohne.push({ text: 'die Auswahl „Preis gesenkt“', suche: { ...suche, gesenkt: undefined } });
  if (suche.lange)
    ohne.push({ text: 'die Auswahl „seit drei Monaten am Markt“', suche: { ...suche, lange: undefined } });
  if (suche.bestaetigt) ohne.push({ text: 'deine Bestätigung', suche: { ...suche, bestaetigt: undefined } });
  if (suche.traegt)
    ohne.push({ text: 'die Auswahl „Trägt sich selbst“', suche: { ...suche, traegt: undefined } });
  const beste = ohne
    .map((o) => ({ ...o, n: filtere(alle, o.suche, ueberschuss).length }))
    .sort((a, b) => b.n - a.n)[0];
  const hinweis =
    beste && beste.n > 0
      ? `Am meisten schließt ${beste.text} aus. Ohne diesen Filter wären es ${beste.n} ${beste.n === 1 ? 'Angebot' : 'Angebote'}.`
      : 'Lockere die Filter oder spule einen Monat vor, dann kommen neue Angebote.';
  return { art: 'gefiltert', hinweis };
}

/** „12 % unter ähnlichen“; `null` bei weniger als 5 % Abstand oder ohne Vergleich, damit die Liste ruhig bleibt. */
export function abstandText(abstandBp: number | null): string | null {
  if (abstandBp === null || Math.abs(abstandBp) < 500) return null;
  return `${formatProzentAusBp(Math.abs(abstandBp), 0)} ${abstandBp < 0 ? 'unter' : 'über'} ähnlichen`;
}

/** „17 % unter dem Üblichen“ zur Miete; `null` ohne Miete oder nahe am Üblichen. */
export function mieteAbstandText(abstandBp: number | null): string | null {
  if (abstandBp === null || Math.abs(abstandBp) < 500) return null;
  return `${formatProzentAusBp(Math.abs(abstandBp), 0)} ${abstandBp < 0 ? 'unter' : 'über'} dem Üblichen`;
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
