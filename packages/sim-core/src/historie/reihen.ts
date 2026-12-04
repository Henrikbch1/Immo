/**
 * Eingebettete Stützstellen für Marktzyklen (Szenario-Rohgerüst, docs/research/20 §B.9). Es sind nur Werte, die in
 * den Research-Dateien stehen. Alles vor 2026 ist Trainingswissen (GESCHÄTZT, LR-01) und kein Bundesbank-Monatswert.
 * Sobald jemand mit Netzzugang SUD119/SU0046 lädt, ersetzt ein Skript diese Liste im selben Format.
 */
import type { ParameterStatus } from '../parameter/parameter.ts';

export interface Stuetzstelle {
  /** Jahr und Monat 1 bis 12. */
  jahr: number;
  monat: number;
  /** Effektivzins 10 Jahre in Basispunkten. */
  bp: number;
  status: ParameterStatus;
  quelle: string;
}

const T = 'docs/research/20 §B.9 (Trainingswissen, Vault Zins)';

export const BAUZINS_STUETZSTELLEN: readonly Stuetzstelle[] = [
  { jahr: 1995, monat: 1, bp: 800, status: 'GESCHÄTZT', quelle: `${T}: „weit über 8 %“, Untergrenze` },
  { jahr: 2009, monat: 1, bp: 450, status: 'GESCHÄTZT', quelle: `${T}: 2009 ≈ 4,5 %` },
  { jahr: 2013, monat: 1, bp: 350, status: 'GESCHÄTZT', quelle: `${T}: 3 bis 4 %, Mitte` },
  { jahr: 2018, monat: 1, bp: 250, status: 'GESCHÄTZT', quelle: `${T}: 2,5 %` },
  { jahr: 2020, monat: 1, bp: 150, status: 'GESCHÄTZT', quelle: `${T}: ≈ 1,5 % (2019 bis 2021)` },
  {
    jahr: 2026,
    monat: 11,
    bp: 430,
    status: 'GESCHÄTZT',
    quelle: 'docs/research/20 §B.1, Web Nov. 2026, Sicherheit B',
  },
];
