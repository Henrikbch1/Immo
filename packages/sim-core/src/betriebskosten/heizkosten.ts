/**
 * Heizkostenverteilung nach HeizkostenV (12 §2.4): Anteil einer Einheit aus Verbrauch und Fläche, Kürzungen und die
 * Abgrenzung des CO₂-Vermieteranteils. Für eine ETW verteilt die WEG bereits auf die Wohnung; diese Funktionen gelten
 * für die Verteilung im Haus (MFH in P5) und für die Kürzungen der Abrechnung.
 */
import { anteil, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';

const EINS = 10_000;
/** Zulässige Verbrauchsanteile v (50, 60, 70 Prozent); 100/0 und 0/100 sind unzulässig (§ 7 HeizkostenV). */
export const VERBRAUCHSANTEILE_BP: readonly number[] = [5_000, 6_000, 7_000];

export interface HeizVerteilung {
  gesamtCent: Cents;
  /** CO₂-Vermieteranteil, vor der Verteilung abzuziehen. */
  co2VermieterCent: Cents;
  /** Verbrauch der Einheit zu allen Einheiten in bp. */
  verbrauchAnteilBp: number;
  /** Fläche der Einheit zu allen Einheiten in bp. */
  flaechenAnteilBp: number;
  /** Anteil der Verbrauchsabrechnung (v) in bp. */
  vBp: number;
}

/** Umzulegende Heizkosten abzüglich CO₂-Vermieteranteil, verteilt nach v × Verbrauch + (1 − v) × Fläche. */
export function heizkostenAnteil(v: HeizVerteilung): { umzulegendCent: Cents; anteilCent: Cents } {
  if (!VERBRAUCHSANTEILE_BP.includes(v.vBp)) throw new RangeError(`Verbrauchsanteil unzulässig: ${v.vBp}`);
  const umzulegendCent = cents(v.gesamtCent - v.co2VermieterCent);
  // Einmal gerundet: umzulegend × (v · Verbrauch + (1 − v) · Fläche), alles in bp.
  const gewichtBp = roundHalfAwayFromZero(
    (v.vBp * v.verbrauchAnteilBp + (EINS - v.vBp) * v.flaechenAnteilBp) / EINS,
  );
  return { umzulegendCent, anteilCent: anteil(umzulegendCent, bp(gewichtBp)) };
}

/** Kürzung eines Heizkostenanteils (Kürzungsrecht des Mieters, § 12 HeizkostenV). */
export function kuerze(anteilCent: Cents, kuerzungBp: number): { kuerzungCent: Cents; restCent: Cents } {
  const kuerzungCent = anteil(anteilCent, bp(Math.min(Math.max(kuerzungBp, 0), EINS)));
  return { kuerzungCent, restCent: cents(anteilCent - kuerzungCent) };
}
