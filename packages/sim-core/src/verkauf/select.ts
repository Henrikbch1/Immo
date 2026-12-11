/**
 * Lesende Sicht auf den Verkauf (Z16): laufender Vorgang je Objekt, Vorschau des Erlöses je Kanal für den Verkaufs-Assistenten
 * und für Z17 (Notverkauf). Liest nur, hash-neutral (INV-08). Der wahre Wert fließt nur in die Gebote der Engine ein, nie in
 * eine Sicht für den Spieler (INV-09): die Vorschau rechnet mit dem Preis, den der Spieler selbst nennt.
 */
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Kanal, Verkaufsvorgang } from './typen.ts';
import { erloesWasserfall, type WasserfallErgebnis } from './wasserfall.ts';

const AKTIV = new Set(['VORBEREITUNG', 'VERMARKTUNG', 'VERHANDLUNG', 'BEURKUNDET']);

/** Der laufende Vorgang eines Objekts (höchstens einer), sonst undefined. */
export function aktiverVorgang(
  s: Pick<Spielstand, 'verkauf'>,
  objektId: string,
): Verkaufsvorgang | undefined {
  for (const id of Object.keys(s.verkauf.vorgaenge).sort()) {
    const v = s.verkauf.vorgaenge[id] as Verkaufsvorgang;
    if (v.objektId === objektId && AKTIV.has(v.status)) return v;
  }
  return undefined;
}

export function aktiveVorgaenge(s: Pick<Spielstand, 'verkauf'>): Verkaufsvorgang[] {
  return Object.keys(s.verkauf.vorgaenge)
    .sort()
    .map((id) => s.verkauf.vorgaenge[id] as Verkaufsvorgang)
    .filter((v) => AKTIV.has(v.status));
}

/**
 * Frühester Vollzugsmonat: Annahme frühestens jetzt (laufendes Inserat) oder nach Vorbereitung und kürzester Vermarktung (vor dem
 * Inserat), dann Beurkundung und Vollzug. Näherung für die Vorschau; die Seite nennt den Monat.
 */
export function fruehesterVollzug(s: Pick<Spielstand, 'uhr' | 'verkauf'>, objektId?: string): MonthIndex {
  const v = objektId !== undefined ? aktiverVorgang(s, objektId) : undefined;
  const bisAnnahme =
    v === undefined
      ? pw('sale.vorbereitung.monate') + pw('sale.dauer.min')
      : v.status === 'VORBEREITUNG'
        ? Math.max(0, v.beginn - s.uhr.monat)
        : 0;
  return plusMonate(s.uhr.monat, bisAnnahme + pw('sale.beurkundung.monate') + pw('sale.vollzug.monate'));
}

export interface VerkaufsVorschau {
  kanal: Kanal;
  ergebnis: WasserfallErgebnis;
}

/** Erlös-Wasserfall je Kanal bei einem Verkaufspreis (liest nur). Ohne Objekt: leer. */
export function verkaufsVorschau(
  s: Spielstand,
  objektId: string,
  preisCent: number,
  kanaele: readonly Kanal[] = ['MAKLER', 'PRIVAT'],
): VerkaufsVorschau[] {
  const vollzug = fruehesterVollzug(s, objektId);
  const v = aktiverVorgang(s, objektId);
  const liste: VerkaufsVorschau[] = [];
  for (const kanal of kanaele) {
    const inserat = v && v.kanal === kanal ? { inseratCent: v.kostenCent } : {};
    const ergebnis = erloesWasserfall(s, objektId, cents(preisCent), vollzug, kanal, inserat);
    if (ergebnis) liste.push({ kanal, ergebnis });
  }
  return liste;
}
