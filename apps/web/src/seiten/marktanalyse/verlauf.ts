/**
 * Entwicklung einer Region (Marktanalyse): Preise und Mieten seit Beginn der Aufzeichnung, die letzten zwölf Monate im Vergleich mit
 * allen Regionen und was das für die Rendite heißt. Reine Funktionen über Kernsichten.
 */
import { regionVerlauf, type Spielstand, type VerlaufPunkt, veraenderungBp, type Welt } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { monatLang } from '../../spiel/texte.ts';

const JAHR = 12;
/** Unter einem halben Prozentpunkt Abstand gelten zwei Veränderungen als gleich. */
const GLEICH_BP = 50;
/** So viele Zeilen zeigt die Tabelle höchstens, sonst jede zweite, vierte und so weiter. */
const TABELLE_MAX = 13;

export interface Entwicklung {
  punkte: VerlaufPunkt[];
  /** Veränderung von Preis und Miete seit dem ersten Stand in Basispunkten, für das Diagramm. */
  linien: { monat: number; werte: [number, number] }[];
  /** Zeitraum des Vergleichs in Worten: „in den letzten 12 Monaten“ oder „seit Januar 2027“. */
  zeitraum: string;
  region: { preis: number; miete: number };
  /** Mittel über alle Regionen mit derselben Aufzeichnung. */
  alle: { preis: number; miete: number; anzahl: number };
}

const seit = (heute: number, damals: number) => Math.round((heute * 10_000) / damals) - 10_000;
const vorzeichen = (bp: number) => `${bp > 0 ? '+' : ''}${formatProzentAusBp(bp, 1)}`;
export const trendText = vorzeichen;

/** Veränderung des Kaufpreises in zwölf Monaten; `null`, solange kein Jahr aufgezeichnet ist. */
export function trendBp(s: Spielstand, welt: Welt, regionId: string): number | null {
  return veraenderungBp(regionVerlauf(s, welt, regionId), JAHR)?.preis ?? null;
}

/** `null`, solange die Region noch keine zwei Stände hat. */
export function entwicklung(s: Spielstand, welt: Welt, regionId: string): Entwicklung | null {
  const punkte = regionVerlauf(s, welt, regionId);
  const [erster, letzter] = [punkte[0], punkte.at(-1)];
  if (!erster || !letzter || punkte.length < 2) return null;
  const monate = Math.min(JAHR, letzter.monat - erster.monat);
  const region = veraenderungBp(punkte, monate);
  if (!region) return null;
  const werte = welt.regionen.flatMap((r) => veraenderungBp(regionVerlauf(s, welt, r.id), monate) ?? []);
  const mittel = (f: (v: { preis: number; miete: number }) => number) =>
    Math.round(werte.reduce((n, v) => n + f(v), 0) / werte.length);
  return {
    punkte,
    linien: punkte.map((p) => ({
      monat: p.monat,
      werte: [seit(p.preisIdx, erster.preisIdx), seit(p.mietIdx, erster.mietIdx)],
    })),
    zeitraum: monate === JAHR ? 'in den letzten 12\u00a0Monaten' : `seit ${monatLang(erster.monat)}`,
    region,
    alle: { preis: mittel((v) => v.preis), miete: mittel((v) => v.miete), anzahl: werte.length },
  };
}

const bewegung = (bp: number) =>
  Math.abs(bp) < 5
    ? 'gleich geblieben'
    : `um ${formatProzentAusBp(Math.abs(bp), 1)} ${bp > 0 ? 'gestiegen' : 'gefallen'}`;

/** Zwei Sätze zu Region und Vergleich. */
export function entwicklungText(name: string, e: Entwicklung): string {
  return (
    `Kaufpreise in ${name} sind ${e.zeitraum} ${bewegung(e.region.preis)}, Mieten bei neuen Verträgen ${bewegung(e.region.miete)}. ` +
    `Im Schnitt aller ${formatZahl(e.alle.anzahl)} Regionen waren es ${vorzeichen(e.alle.preis)} beim Preis und ${vorzeichen(e.alle.miete)} bei der Miete.`
  );
}

/** Was Preis und Miete zusammen für den nächsten Kauf heißen. */
export function renditeText({ region }: Entwicklung): string {
  const abstand = region.preis - region.miete;
  if (Math.abs(abstand) < GLEICH_BP)
    return 'Preise und Mieten laufen im Gleichschritt, die Rendite neuer Käufe bleibt etwa gleich.';
  return abstand > 0
    ? 'Preise laufen den Mieten davon. Wer jetzt kauft, bekommt für sein Geld weniger Miete als am Anfang dieses Zeitraums.'
    : 'Mieten laufen den Preisen davon. Wer jetzt kauft, bekommt für sein Geld mehr Miete als am Anfang dieses Zeitraums.';
}

/** Stände für die Tabelle, ausgedünnt; Anfang und heute sind immer dabei. */
export function tabellenPunkte(punkte: readonly VerlaufPunkt[]): VerlaufPunkt[] {
  let schritt = 1;
  while (Math.ceil((punkte.length - 1) / schritt) + 1 > TABELLE_MAX) schritt *= 2;
  return punkte.filter((_, i) => i % schritt === 0 || i === punkte.length - 1);
}
