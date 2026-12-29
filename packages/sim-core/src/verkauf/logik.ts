/**
 * Reine Logik des Verkaufs (02 §2.16, Z16): erlaubte Statusübergänge, Nachfrage `λ`, Interessenten und Gebote aus dem Strom
 * `SALE`, Erwartungsgebot (ohne Zufall, für Vorschau und Anti-Exploit-Tests). Gebote verteilen sich um den wahren Wert
 * (`wertKern`, INV-17): `Kaufgebot = Wert × (1 − Abschlag + σ · z)`, nie über dem Listenpreis. Die Nachfrage sinkt mit dem Überpreis.
 */

import { rundePreis } from '../angebote/logik.ts';
import { angebotParameter } from '../angebote/parameter.ts';
import { normalzahl } from '../bewertung/sichten.ts';
import { expDet } from '../kern/detmath.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Kanal, Kaufgebot, VerkaufStatus } from './typen.ts';

const EINS = 10_000;
const MAX_INTERESSENTEN = 8;

/** Erlaubte Übergänge des Zustandsautomaten (Tabelle für Test und Oberfläche). */
export const VERKAUF_UEBERGAENGE: Readonly<Record<VerkaufStatus, readonly VerkaufStatus[]>> = {
  VORBEREITUNG: ['VERMARKTUNG', 'ABGEBROCHEN'],
  VERMARKTUNG: ['VERHANDLUNG', 'ABGEBROCHEN'],
  VERHANDLUNG: ['BEURKUNDET', 'VERMARKTUNG', 'ABGEBROCHEN'],
  BEURKUNDET: ['VOLLZOGEN', 'VERMARKTUNG'],
  VOLLZOGEN: [],
  ABGEBROCHEN: [],
};

export function verkaufUebergangErlaubt(von: VerkaufStatus, nach: VerkaufStatus): boolean {
  return VERKAUF_UEBERGAENGE[von].includes(nach);
}

/** Verhältnis Listenpreis zu wahrem Wert in Basispunkten (10 000 = marktgerecht). */
export function preisVerhaeltnisBp(listenCent: number, wertCent: number): number {
  if (wertCent <= 0) return EINS;
  return roundHalfAwayFromZero((listenCent * EINS) / wertCent);
}

/** Nachfragefaktor nach Preis: unter dem Wert mehr, darüber deutlich weniger (nie unter 0). */
export function preisFaktor(verhaeltnisBp: number): number {
  if (verhaeltnisBp > EINS)
    return Math.max(0, 1 - (pw('sale.lambda.elastizitaet') * (verhaeltnisBp - EINS)) / EINS);
  return 1 + (pw('sale.lambda.unterpreis') * (EINS - verhaeltnisBp)) / EINS;
}

/** Erwartete Interessenten je Monat für einen Preis. */
export function lambdaMonat(listenCent: number, wertCent: number, kanal: Kanal): number {
  const basis = pw('sale.lambda.basis') / 100;
  const kanalFaktor = kanal === 'PRIVAT' ? pw('sale.lambda.kanal.PRIVAT') / EINS : 1;
  return basis * kanalFaktor * preisFaktor(preisVerhaeltnisBp(listenCent, wertCent));
}

/** Poisson-verteilte Anzahl (Knuth) aus dem Strom; höchstens `MAX_INTERESSENTEN`. */
export function poissonAnzahl(z: Zufall, lambda: number): number {
  if (lambda <= 0) return 0;
  const grenze = expDet(-lambda);
  let k = 0;
  let p = 1;
  for (;;) {
    p *= z.zahl(k);
    if (p <= grenze || k >= MAX_INTERESSENTEN) return k;
    k += 1;
  }
}

/** Gebotspreis eines Interessenten, oder null, wenn er unter der Annahmeschwelle bleibt. */
export function gebotsPreis(wertCent: number, listenCent: number, z: Zufall): Cents | null {
  const faktor = EINS - pw('sale.abschlag') + pw('sale.gebot.sigma') * normalzahl(z);
  const roh = roundHalfAwayFromZero((wertCent * faktor) / EINS);
  // Käufer bieten glatte Beträge, wie Verkäufer sie verlangen; der Listenpreis selbst gilt, wie er ist.
  const preis = roh >= listenCent ? listenCent : Math.min(rundePreis(roh, angebotParameter()), listenCent);
  if (preis < roundHalfAwayFromZero((listenCent * pw('sale.gebot.minAnteil')) / EINS)) return null;
  return cents(preis);
}

/**
 * Gebote eines Monats: Poisson-Zahl an Interessenten, jeder mit eigenem Strom (`rng` mit Vorgang, Monat, Nummer). Nur der Wert
 * und die Preise gehen ein, nie die Spielerhandlung (Hash-Neutralität der Vorschau liegt beim Aufrufer).
 */
export function interessentenImMonat(
  rng: (...schluessel: (string | number)[]) => Zufall,
  vorgangId: string,
  monat: MonthIndex,
  wertCent: number,
  listenCent: number,
  kanal: Kanal,
  naechsteNr: number,
): Kaufgebot[] {
  const n = poissonAnzahl(rng(vorgangId, monat, 'interessenten'), lambdaMonat(listenCent, wertCent, kanal));
  const gebote: Kaufgebot[] = [];
  for (let i = 0; i < n; i++) {
    const preis = gebotsPreis(wertCent, listenCent, rng(vorgangId, monat, 'gebot', i));
    if (preis === null) continue;
    gebote.push({ id: `B${naechsteNr + gebote.length}`, monat, preisCent: preis, status: 'OFFEN' });
  }
  return gebote;
}

/** Erwartungsgebot ohne Zufall: Wert minus Verhandlungsabschlag, höchstens der Listenpreis (Vorschau, Anti-Exploit). */
export function erwartetesGebot(wertCent: number, listenCent: number): Cents {
  return cents(Math.min(listenCent, roundHalfAwayFromZero((wertCent * (EINS - pw('sale.abschlag'))) / EINS)));
}
