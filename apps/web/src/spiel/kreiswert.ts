/**
 * Vom Kreis zum Marktwert (ZL): Bestandsmiete im Zensus 2022 → Angebotsmiete → Kaufpreis. Eigene Datei ohne Katalog und
 * Regeln, damit auch das Regionsprofil den Rechenweg zeigen kann, ohne die ganze Welt zu laden.
 */
import { BESTANDSMIETE_QUELLE, bestandsmieteFuer, type Marktwert, malFaktorBp } from '@immo/data';
import { type Lageklasse, type ParameterId, pw } from '@immo/sim-core';

export type Kennzahl = Marktwert['kennzahl'];

export const STRUKTUR: Record<Lageklasse, ParameterId> = {
  A: 'welt.struktur.miete.A',
  B: 'welt.struktur.miete.B',
  C: 'welt.struktur.miete.C',
  D: 'welt.struktur.miete.D',
};
export const KAUFPREISFAKTOR: Record<Lageklasse, ParameterId> = {
  A: 'welt.kaufpreisfaktor.A',
  B: 'welt.kaufpreisfaktor.B',
  C: 'welt.kaufpreisfaktor.C',
  D: 'welt.kaufpreisfaktor.D',
};
const MONATE = 12;

/** Kreiswert mit Strukturfaktor (Basispunkte, 10.000 = 1); Herkunft als Quellen- und Parameter-Id. */
export interface KreisWert {
  wert: number;
  faktorBp: number;
  quelle: string;
}

/**
 * Lageklasse der Referenzregion als A bis D. Bei Zwischenstufen wie „A/B“ gilt die erste (bessere) Klasse;
 * das ist eine Spielentscheidung (DESIGN), die Zuordnung selbst ist ein Vorschlag aus Plan 09 §6.
 */
export function lageklasseVon(text: string): Lageklasse {
  const k = text.trim().charAt(0);
  if (k === 'A' || k === 'B' || k === 'C' || k === 'D') return k;
  throw new RangeError(`Lageklasse unbekannt: ${text}`);
}

/**
 * Kreiswert aus dem Zensus: Bestandsmiete × Abstand zur Angebotsmiete; der Kaufpreis ist die Jahresmiete mal dem
 * Kaufpreisfaktor der Lageklasse. So passen Preis und Miete einer Region immer zueinander.
 */
export function kreisWertAus(ars: string, kennzahl: Kennzahl, lageklasse: Lageklasse): KreisWert | undefined {
  const bestand = bestandsmieteFuer(ars);
  if (!bestand) return undefined;
  const struktur = STRUKTUR[lageklasse];
  const miete: KreisWert = {
    wert: bestand.centJeM2,
    faktorBp: pw(struktur),
    quelle: `${BESTANDSMIETE_QUELLE} × ${struktur}`,
  };
  if (kennzahl === 'angebotsmiete') return miete;
  const faktor = KAUFPREISFAKTOR[lageklasse];
  return {
    wert: malFaktorBp(miete.wert, miete.faktorBp) * MONATE,
    faktorBp: pw(faktor),
    quelle: `${miete.quelle} × ${faktor}`,
  };
}
