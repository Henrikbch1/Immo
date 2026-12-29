/**
 * Miete im Vergleich (ZP2 T5): die Miete je m² gegen das Übliche der Region. Das Übliche ist der Marktwert der Region aus der
 * Marktanalyse, ein Durchschnitt ohne Lage, Zustand und Größe. Was der Markt für genau dieses Objekt hergibt, bleibt verdeckt (INV-09).
 */
import {
  type AngebotSicht,
  besteSchaetzung,
  type MonthIndex,
  type RegionSicht,
  regelFuerRegion,
  type Welt,
} from '@immo/sim-core';

const EINS = 10_000;

/** Vermietete Fläche laut Exposé in Hundertstel m². */
function vermietetM2x100(e: AngebotSicht['expose']): number {
  if (!e.einheiten) return e.istMieteCent > 0 ? e.flaecheM2x100 : 0;
  return e.einheiten.reduce((n, x) => n + (x.istMieteCent > 0 ? x.flaecheM2x100 : 0), 0);
}

export function mieteJeM2(e: AngebotSicht['expose']): number {
  const f = vermietetM2x100(e);
  return f > 0 ? Math.round((e.istMieteCent * 100) / f) : 0;
}

export function mieteAbstandBp(mieteJeM2Cent: number, ueblichJeM2Cent: number): number | null {
  if (mieteJeM2Cent <= 0 || ueblichJeM2Cent <= 0) return null;
  return Math.round((mieteJeM2Cent * EINS) / ueblichJeM2Cent) - EINS;
}

export interface Mietvergleich {
  mieteJeM2Cent: number;
  geprueft: boolean;
  ueblichJeM2Cent: number;
  ueblichGeschaetzt: boolean;
  /** Negativ: unter dem Üblichen. */
  abstandBp: number;
  /** Miete im Monat zum üblichen Preis minus heutige Miete, Cent; positiv heißt Luft nach oben. */
  spielraumCent: number;
  /** Leere Wohnungen eines Hauses, sie zählen nicht mit. */
  leer: number;
  /** So viel darf die Miete im laufenden Vertrag in drei Jahren höchstens steigen. */
  kappungBp: number;
}

/** Vergleich mit deinem besten Wissen über Miete und Fläche; `null` ohne Miete oder ohne Marktwert. */
export function mietvergleich(
  sicht: AngebotSicht,
  region: RegionSicht | null,
  welt: Welt,
  monat: MonthIndex,
): Mietvergleich | null {
  const vermietet = vermietetM2x100(sicht.expose);
  const miete = besteSchaetzung(sicht, 'IST_MIETE');
  const flaeche = besteSchaetzung(sicht, 'WOHNFLAECHE')?.wert ?? sicht.expose.flaecheM2x100;
  if (!region || !miete || miete.wert <= 0 || vermietet <= 0) return null;
  // Hast du nachgemessen, gilt dein Maß anteilig auch für die vermietete Fläche.
  const m2x100 = (vermietet * flaeche) / sicht.expose.flaecheM2x100;
  const jeM2 = Math.round((miete.wert * 100) / m2x100);
  const ueblich = region.miete.centJeM2;
  const abstandBp = mieteAbstandBp(jeM2, ueblich);
  if (abstandBp === null) return null;
  return {
    mieteJeM2Cent: jeM2,
    geprueft: !miete.geschaetzt,
    ueblichJeM2Cent: ueblich,
    ueblichGeschaetzt: region.miete.status !== 'BELEGT',
    abstandBp,
    spielraumCent: Math.round((ueblich * m2x100) / 100) - miete.wert,
    leer: sicht.expose.einheiten?.filter((x) => x.istMieteCent <= 0).length ?? 0,
    kappungBp: regelFuerRegion(welt, region.id, 'kappungsgrenze', monat).wert,
  };
}
