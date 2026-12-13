/**
 * Ansicht der Musterlösung (Z18 T7): die Schritte des Kapitels mit den Zahlen aus dem Replay im Kern und dem Fading nach
 * 03 §3.8.3. Eine Aktion, die du schon aus einem früheren, abgeschlossenen Kapitel kennst, erscheint verkürzt, danach ausgeblendet;
 * nach dem Abschluss des Kapitels lässt sich immer alles zeigen. Die Zahlen stehen nie im Text, sondern kommen aus dem Kern.
 */
import { type Kapitel, kapitelSpiel, type Schritt, spieleMusterloesung } from '@immo/content';
import { szenarioPerId } from '@immo/data';
import type { Welt } from '@immo/sim-core';
import { formatWert } from '../../texte/kennzahlen.ts';
import type { Fading } from '../lernpfad/ansicht.ts';
import { fadingFuer } from '../lernpfad/ansicht.ts';

export interface ZahlAnsicht {
  schluessel: string;
  titel: string;
  wert: number;
  text: string;
  index: number;
}

export interface SchrittAnsicht {
  schritt: Schritt;
  fading: Fading;
  /** Text je nach Fading; `null` bei ausgeblendeten Schritten (sie stehen nur als Merkzeile). */
  text: string | null;
  zahlen: ZahlAnsicht[];
}

export interface MusterloesungAnsicht {
  kapitel: Kapitel;
  annahmen: string;
  schritte: SchrittAnsicht[];
}

const EINHEIT = { EURO: 'EUR', BP: 'BP', MONATE: 'ANZAHL', JAHRE: 'JAHRE' } as const;

/** Wie oft du die Aktion in früher abgeschlossenen Kapiteln schon gesehen hast. */
export function frueherGesehen(
  kapitel: Kapitel,
  alle: readonly Kapitel[],
  abgeschlossen: ReadonlySet<string>,
) {
  const zaehler: Record<string, number> = {};
  for (const k of alle) {
    if (k.id === kapitel.id || !abgeschlossen.has(k.id)) continue;
    for (const s of k.musterloesung.schritte) zaehler[s.aktion.aktion] = (zaehler[s.aktion.aktion] ?? 0) + 1;
  }
  return zaehler;
}

const ZEIT_ZUSATZ = { MONAT: ' je Monat', JAHR: ' pro Jahr', EINMALIG: '' } as const;

/** Zahl mit Einheit und Zeitbezug („3 Monate“, „599,87 € je Monat“, „4,50 % pro Jahr“). */
export function zahlText(
  wert: number,
  einheit: keyof typeof EINHEIT,
  zeit: keyof typeof ZEIT_ZUSATZ = 'EINMALIG',
): string {
  if (einheit === 'MONATE') return `${wert} ${wert === 1 ? 'Monat' : 'Monate'}`;
  return `${formatWert(wert, EINHEIT[einheit])}${ZEIT_ZUSATZ[zeit]}`;
}

export function musterloesungAnsicht(
  kapitel: Kapitel,
  welt: Welt,
  gesehen: Readonly<Record<string, number>>,
  alleZeigen: boolean,
): MusterloesungAnsicht {
  const sz = szenarioPerId(kapitel.szenario);
  if (!sz?.seedFix) throw new RangeError(`Szenario ${kapitel.szenario} hat keinen festen Seed`);
  const start = kapitelSpiel(kapitel, welt, sz.seedFix);
  const lauf = spieleMusterloesung(start, welt, kapitel);
  const schritte = lauf.schritte.map((l) => {
    const fading: Fading = alleZeigen ? 'voll' : fadingFuer(gesehen[l.schritt.aktion.aktion] ?? 0);
    const zahlen = l.schritt.zahlen.map((z, index) => {
      const wert = l.zahlen[z.schluessel];
      if (wert === undefined) throw new RangeError(`Zahl ${z.schluessel} fehlt im Schritt ${l.schritt.id}`);
      return {
        schluessel: z.schluessel,
        titel: z.titel,
        wert,
        text: formatWert(wert, EINHEIT[z.einheit]),
        index,
      };
    });
    const text = fading === 'voll' ? l.schritt.text : fading === 'kurz' ? l.schritt.kurz : null;
    return { schritt: l.schritt, fading, text, zahlen };
  });
  return { kapitel, annahmen: kapitel.musterloesung.annahmen, schritte };
}
