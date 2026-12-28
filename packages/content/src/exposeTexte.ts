/** Sätze des Exposés (G-05, Z25 T6): je Baustein mehrere Fassungen und eine Erklärung für den Lernmodus. */
import type { ExposeBaustein } from '@immo/sim-core';
import expose from '../daten/dokumente/expose.json' with { type: 'json' };
import type { ExposeTexte } from './schema/dokument.ts';

export const EXPOSE_TEXTE = expose as ExposeTexte;

/** Fassung nach der Variante des Kerns. */
export const fassung = (fassungen: readonly string[], variante: number): string =>
  fassungen[variante % fassungen.length] as string;

/** Satz des Maklers oder Verkäufers zu einem Baustein des Exposés. */
export const exposeSatz = (b: ExposeBaustein, variante: number): string =>
  fassung(EXPOSE_TEXTE.bausteine[b].fassungen, variante);

export const exposeErklaerung = (b: ExposeBaustein): string => EXPOSE_TEXTE.bausteine[b].erklaerung;
