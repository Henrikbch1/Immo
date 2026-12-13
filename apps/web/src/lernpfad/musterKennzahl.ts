import type { Schritt } from '@immo/content';
import { abgeleitet, eingabe, type Kennzahl, type KennzahlEinheit } from '@immo/sim-core';
import { MUSTER_TITEL } from '../texte/kennzahlen.ts';

const EINHEIT: Record<Schritt['zahlen'][number]['einheit'], KennzahlEinheit> = {
  EURO: 'EUR',
  BP: 'BP',
  MONATE: 'ANZAHL',
  JAHRE: 'JAHRE',
};

/**
 * Macht aus einer Zahl der Musterlösung eine Kennzahl für die Erklär-Karte. Der Wert kommt aus dem Kern (Replay), der Titel
 * aus dem Kapitel; die Herleitung nennt den Posten, aus dem er stammt.
 */
export function musterKennzahl(kapitel: string, schritt: Schritt, index: number, wert: number): Kennzahl {
  const z = schritt.zahlen[index];
  if (!z) throw new RangeError(`Schritt ${schritt.id} hat keine Zahl ${index}`);
  const schluessel = `muster.${kapitel}.${schritt.id}.${z.schluessel}`;
  MUSTER_TITEL.set(schluessel, z.titel);
  const einheit = EINHEIT[z.einheit];
  return abgeleitet({
    schluessel,
    einheit,
    zeitbezug: z.zeit ?? 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe(z.titel, wert, einheit)],
  });
}
