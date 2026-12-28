/**
 * Unterlagen in Worten (Z25 T7): Sätze der Stellen mit ihren Werten, Namen der Dokumente und wo eine Stelle steht. Der Kern liefert Codes und
 * Zahlen, die Sätze kommen aus `@immo/content`.
 */
import { BAUTEIL_GENITIV, dokumentKopf, fassung, fuelle, stellenText } from '@immo/content';
import type {
  DokumentArt,
  DokumenteSicht,
  DokumentSicht,
  DokumentWerte,
  MangelCode,
  MonthIndex,
  StelleImBlatt,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { euro, flaeche, monatLang } from './texte.ts';

type Stelle = Pick<StelleImBlatt, 'id' | 'variante' | 'werte'>;

/** Wert für einen Platzhalter, der Name sagt die Einheit (`DokumentWerte` im Kern). */
export function wertText(name: string, wert: number | string | undefined): string {
  if (typeof wert === 'string') return name === 'bauteil' ? (BAUTEIL_GENITIV[wert] ?? wert) : wert;
  if (wert === undefined) return '';
  // Der Minderwert ist geschätzt, Cent wären falsche Genauigkeit. Alles andere steht so auf dem Papier.
  if (name === 'minderwertCent') return euro(wert, true);
  if (name.endsWith('Cent')) return euro(wert, wert % 100 === 0);
  if (name.endsWith('M2x100')) return flaeche(wert);
  if (name.endsWith('Bp')) return `${formatZahl(wert, 0)} von ${formatZahl(10_000, 0)}`;
  if (name.endsWith('Monat')) return monatLang(wert as MonthIndex);
  return String(wert);
}

const setzeEin = (text: string, werte: DokumentWerte) => fuelle(text, (n) => wertText(n, werte[n]));

/** Der Satz, wie er im Dokument steht. */
export const stellenSatz = (s: Stelle): string => {
  const { fassungen } = stellenText(s.id, s.werte);
  return setzeEin(fassung(fassungen, s.variante), s.werte);
};

export const stellenTitel = (s: Stelle): string => setzeEin(stellenText(s.id, s.werte).titel, s.werte);

/** Begründung zum Urteil, erst nach dem Abschluss vorhanden. */
export function begruendung(s: StelleImBlatt): string {
  if (!s.aufloesung) return '';
  const text = stellenText(s.id, s.werte).aufloesung[s.aufloesung.urteil] ?? '';
  return setzeEin(text, { ...s.werte, ...s.aufloesung.werte });
}

export const dokumentName = (art: DokumentArt, haus: boolean): string => dokumentKopf(art, haus).titel;

export const dokumentKopfzeile = (art: DokumentArt, haus: boolean, kopf: DokumentWerte): string =>
  setzeEin(dokumentKopf(art, haus).kopf, kopf);

/** Nummer auf der Tagesordnung; nur Protokolle haben eine. */
export function punktNr(art: DokumentArt, stellen: readonly Stelle[], id: string): number | null {
  if (art !== 'PROTOKOLL' && art !== 'PROTOKOLL_VORJAHR') return null;
  return stellen.findIndex((s) => s.id === id) + 1;
}

/** Wo die Stelle im Dokument steht: „Tagesordnungspunkt 3“, „Grundbuch, Abteilung II, Eintrag 2“, „Mietkonto“. */
export function stellenOrt(art: DokumentArt, stellen: readonly Stelle[], s: Stelle): string {
  const nr = punktNr(art, stellen, s.id);
  if (nr !== null) return `Tagesordnungspunkt ${nr}`;
  const titel = stellenTitel(s);
  const gleiche = stellen.filter((x) => stellenTitel(x) === titel);
  return gleiche.length > 1 ? `${titel}, Eintrag ${gleiche.indexOf(s) + 1}` : titel;
}

/** Kurzform für Sätze außerhalb der Seite: „Protokoll“, „Mieterliste“. */
const KURZNAME: Readonly<Record<DokumentArt, string>> = {
  ANSCHREIBEN: 'Anschreiben',
  PROTOKOLL: 'Protokoll',
  PROTOKOLL_VORJAHR: 'Protokoll aus dem Vorjahr',
  WIRTSCHAFTSPLAN: 'Wirtschaftsplan',
  KOSTENAUFSTELLUNG: 'Kostenaufstellung',
  MIETVERTRAG: 'Mietvertrag',
  LASTEN: 'Grundbuch und Baulasten',
  ENERGIEAUSWEIS: 'Energieausweis',
  VERSICHERUNG: 'Versicherungsnachweis',
};
export const dokumentKurz = (art: DokumentArt, haus: boolean): string =>
  haus && art === 'MIETVERTRAG' ? 'Mieterliste' : KURZNAME[art];

/** Fundstelle für Gebot und Rückblick: „Protokoll, Tagesordnungspunkt 3“. Das Baulastenverzeichnis steht für sich. */
export function fundstelle(d: DokumentSicht, s: Stelle, haus: boolean): string {
  const ort = stellenOrt(d.art, d.blatt?.stellen ?? [s], s);
  return d.art === 'LASTEN' ? ort : `${dokumentKurz(d.art, haus)}, ${ort}`;
}

const MANGEL_JE_STELLE: Readonly<Record<string, MangelCode>> = {
  'PROTOKOLL.MASSNAHME': 'SONDERUMLAGE',
  'LASTEN.BAULAST': 'BAULAST',
  'MIETVERTRAG.ZAHLUNGEN': 'MIETRUECKSTAND',
};

/** Womit du einen Mangel belegst: je Mangel die Stelle im Papier. Leer, solange du nicht selbst gelesen und abgeschlossen hast. */
export function belege(d: DokumenteSicht | null, haus: boolean): Partial<Record<MangelCode, string>> {
  const aus: Partial<Record<MangelCode, string>> = {};
  for (const dokument of d?.dokumente ?? [])
    for (const s of dokument.blatt?.stellen ?? []) {
      if (!s.angestrichen || !s.aufloesung) continue;
      const code =
        s.id.startsWith('MIETVERTRAG.EINHEIT.') && Number(s.werte.offenCent) > 0
          ? 'MIETRUECKSTAND'
          : MANGEL_JE_STELLE[s.id];
      if (!code || aus[code]) continue;
      aus[code] = fundstelle(dokument, s, haus);
    }
  return aus;
}
