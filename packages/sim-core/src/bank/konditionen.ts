/**
 * Konditionen (02 §2.6, research/10 §2.5): Sollzins = Basiszins(Bindung) + Spread nach Beleihungsauslauf
 * + Spread über Marktwert + Spread Vollfinanzierung. Alle Spreads sind Registry-Parameter (`bank.spread.*`, GESCHÄTZT, LR-18).
 * Der Basiszins ist der 10-Jahres-Bauzins aus dem Makro-Zustand plus Aufschlag je Bindung. Verhandlung gibt es erst später.
 */
import { abgeleitet, ausParameter, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { powInt } from '../kern/detmath.ts';
import { type Bp, bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type ParameterId, pw } from '../parameter/parameter.ts';

export type Zinsbindung = 5 | 10 | 15 | 20;

/** Obergrenzen der Staffel Beleihungsauslauf in Basispunkten (Teil der Parameter-IDs `bank.spread.beleihung.bisNN`). */
const STAFFEL: ReadonlyArray<readonly [grenzeBp: number, id: ParameterId]> = [
  [6_000, 'bank.spread.beleihung.bis60'],
  [8_000, 'bank.spread.beleihung.bis80'],
  [9_000, 'bank.spread.beleihung.bis90'],
  [10_000, 'bank.spread.beleihung.bis100'],
];
const STAFFEL_OBERSTE: ParameterId = 'bank.spread.beleihung.bis110';

/** Parameter der Staffelstufe für einen Beleihungsauslauf (Grenzen inklusive, darüber die oberste Stufe). */
export function staffelParameter(beleihungsauslaufBp: number): ParameterId {
  for (const [grenze, id] of STAFFEL) if (beleihungsauslaufBp <= grenze) return id;
  return STAFFEL_OBERSTE;
}

/** Basiszins für eine Zinsbindung: 10-Jahres-Bauzins plus Aufschlag der Zinsstruktur (GESCHÄTZT, LR-18). */
export function basiszins(bauzins10Bp: Bp, bindungJahre: Zinsbindung): Bp {
  return bp(bauzins10Bp + pw(`bank.basiszins.aufschlag.${bindungJahre}`));
}

export function konditionen(x: {
  basisBp: Bp;
  beleihungsauslaufBp: number;
  ueberMarktwert: boolean;
  vollfinanzierung: boolean;
}): { sollzinsBp: Bp; herleitung: Kennzahl } {
  const herleitung = abgeleitet({
    schluessel: 'bank.sollzins',
    einheit: 'BP',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [
      { schluessel: 'eingabe.basiszins', op: '+', wert: x.basisBp, einheit: 'BP' },
      ausParameter(staffelParameter(x.beleihungsauslaufBp), '+'),
      ...(x.ueberMarktwert ? [ausParameter('bank.spread.ueberMarktwert', '+')] : []),
      ...(x.vollfinanzierung ? [ausParameter('bank.spread.vollfinanzierung', '+')] : []),
    ],
  });
  return { sollzinsBp: bp(roundHalfAwayFromZero(herleitung.wert)), herleitung };
}

/**
 * Effektivzins als Näherung: monatliche Verzinsung auf ein Jahr hochgerechnet, ((1 + Sollzins ÷ 12)^12 − 1).
 * Ohne Gebühren und Disagio (Vereinfachung `VEREINFACHUNG_OHNE_GEBUEHREN`); der Vergleich zwischen Angeboten bleibt richtig.
 */
export function effektivzinsBp(sollzinsBp: Bp): Bp {
  const monatsSatz = sollzinsBp / 10_000 / 12;
  return bp(roundHalfAwayFromZero((powInt(1 + monatsSatz, 12) - 1) * 10_000));
}
