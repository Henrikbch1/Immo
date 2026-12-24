/**
 * Verteilt die Einheiten eines Mehrfamilienhauses auf Geschosse und Stapel (ADR 0014). Ein Stapel sind die Wohnungen übereinander: Sie
 * teilen sich Wände und Leitungen und sind deshalb gleich groß. Ohne Zufall und ohne Importe, weil auch der Angebotsgenerator
 * (`angebote/logik.ts`) die Flächen danach vergibt.
 */
export interface Wohnlage {
  /** Laufende Nummer ab 1, von unten nach oben und von links nach rechts. */
  nr: number;
  /** 0 Erdgeschoss. */
  etage: number;
  /** 0 links vom Treppenhaus, 1 rechts, gesehen von der Straße. */
  stapel: 0 | 1;
}

/** Bis zu dieser Zahl von Einheiten liegt je Geschoss nur eine Wohnung (Zeichenannahme). */
const EINSPAENNER_BIS = 3;

/** Bei ungerader Zahl liegt im Erdgeschoss rechts keine Wohnung, sondern Nebenräume. */
export function hausAufteilung(einheiten: number): Wohnlage[] {
  if (einheiten <= EINSPAENNER_BIS)
    return Array.from({ length: einheiten }, (_, i) => ({ nr: i + 1, etage: i, stapel: 0 as const }));
  const versatz = einheiten % 2;
  return Array.from({ length: einheiten }, (_, i) => {
    const platz = i === 0 ? 0 : i + versatz;
    return { nr: i + 1, etage: Math.floor(platz / 2), stapel: (platz % 2) as 0 | 1 };
  });
}
