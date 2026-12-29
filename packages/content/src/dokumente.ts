/**
 * Texte der Unterlagen (Z25 T6). Der Kern liefert Codes, Fassung und Werte, hier stehen die Sätze. Platzhalter wie
 * `{gesamtCent}` füllt die Oberfläche mit formatierten Werten; der Name sagt die Einheit (`DokumentWerte` im Kern).
 */
import type { DokumentArt, DokumentWerte, StellenId } from '@immo/sim-core';
import anschreiben from '../daten/dokumente/anschreiben.json' with { type: 'json' };
import energieausweis from '../daten/dokumente/energieausweis.json' with { type: 'json' };
import kostenaufstellung from '../daten/dokumente/kostenaufstellung.json' with { type: 'json' };
import lasten from '../daten/dokumente/lasten.json' with { type: 'json' };
import mietvertrag from '../daten/dokumente/mietvertrag.json' with { type: 'json' };
import protokoll from '../daten/dokumente/protokoll.json' with { type: 'json' };
import protokollVorjahr from '../daten/dokumente/protokollVorjahr.json' with { type: 'json' };
import versicherung from '../daten/dokumente/versicherung.json' with { type: 'json' };
import wirtschaftsplan from '../daten/dokumente/wirtschaftsplan.json' with { type: 'json' };
import type { DokumentText, StellenText } from './schema/dokument.ts';

/** Das Schema (`schema/dokument.ts`) prüfen die Tests, nicht jeder Start (P-03). */
export const DOKUMENT_TEXTE: readonly DokumentText[] = [
  anschreiben,
  protokoll,
  protokollVorjahr,
  wirtschaftsplan,
  kostenaufstellung,
  mietvertrag,
  lasten,
  energieausweis,
  versicherung,
] as DokumentText[];

const JE_ART = new Map(DOKUMENT_TEXTE.map((d) => [d.art, d]));
const JE_STELLE = new Map(DOKUMENT_TEXTE.flatMap((d) => d.stellen.map((s) => [s.id, s] as const)));

/** Titel und Kopfzeile des Blatts, noch mit Platzhaltern. Kopfzeile leer, wenn das Dokument keine hat. */
export function dokumentKopf(art: DokumentArt, haus: boolean): { titel: string; kopf: string } {
  const d = JE_ART.get(art);
  if (!d) throw new RangeError(`Dokument ohne Text: ${art}`);
  return {
    titel: (haus ? d.titelHaus : undefined) ?? d.titel,
    kopf: (haus ? d.kopfHaus : undefined) ?? d.kopf ?? '',
  };
}

/** Text zu einer Stelle. Ein ausgeglichenes Mietkonto und eine leere Einheit haben eigene Sätze: „0 € sind offen“ schreibt niemand. */
export function stellenText(id: StellenId, werte: DokumentWerte): StellenText {
  const ohneNr = id.replace(/\.\d+$/, '');
  const schluessel =
    ohneNr === 'MIETVERTRAG.ZAHLUNGEN' && werte.offenCent === 0
      ? 'MIETVERTRAG.ZAHLUNGEN_OHNE'
      : ohneNr === 'MIETVERTRAG.EINHEIT' && werte.mieteCent === 0
        ? 'MIETVERTRAG.EINHEIT_LEER'
        : ohneNr;
  const t = JE_STELLE.get(schluessel);
  if (!t) throw new RangeError(`Stelle ohne Text: ${id}`);
  return t;
}

const PLATZHALTER = /\{([A-Za-z0-9]+)\}/g;

export const platzhalterIn = (text: string): string[] =>
  [...new Set([...text.matchAll(PLATZHALTER)].map((m) => m[1] as string))].sort();

/** Setzt die Werte ein, die `format` je Platzhalter liefert. */
export const fuelle = (text: string, format: (name: string) => string): string =>
  text.replace(PLATZHALTER, (_, name: string) => format(name));

/** Gemeinschaftseigentum im Genitiv, passend zu „Erneuerung …“. */
export const BAUTEIL_GENITIV: Readonly<Record<string, string>> = {
  DACH: 'des Dachs',
  FASSADE: 'der Fassade',
  FENSTER: 'der Fenster',
  LEITUNGEN: 'der Leitungen im Haus',
};
