/**
 * Baumaße für die Zeichnung (DESIGN, ADR 0014): Spannen, aus denen der Generator würfelt. Sie bestimmen nur, wie eine Wohnung
 * aussieht. Fachliche Grenzen, nach denen der Schnitt bewertet wird, stehen als Parameter in `parameter.ts`.
 */
import type { Baujahrklasse } from '../bewertung/parameter.ts';
import type { RaumArt } from './typen.ts';

export const WAND = 12;
export const TRENNWAND = 24;
export const AUSSENWAND: Readonly<Record<Baujahrklasse, number>> = {
  ALTBAU: 38,
  NACHKRIEG: 30,
  MODERN: 34,
  JUNG: 40,
};

export const TUER_B = 80;
export const EINGANG_B = 95;
/** So viel gemeinsame Wand braucht eine Tür mindestens (Türblatt und Leibung). */
export const TUER_PLATZ = 96;

/** Lichte Gebäudetiefe einer durchgesteckten Wohnung. */
export const TIEFE: Readonly<Record<Baujahrklasse, readonly [number, number]>> = {
  ALTBAU: [1_020, 1_240],
  NACHKRIEG: [860, 1_040],
  MODERN: [980, 1_160],
  JUNG: [1_020, 1_220],
};

/** Zielgröße je Raum in m² × 100, danach werden die Breiten verteilt. */
export const ZIEL: Readonly<Record<RaumArt, number>> = {
  /** Diele im Mehrspänner; der Flur der Zeile bekommt seine Breite aus der Vorlage. */
  FLUR: 420,
  WOHNEN: 2_150,
  WOHNKUECHE: 3_100,
  SCHLAFEN: 1_450,
  ZIMMER: 1_150,
  KUECHE: 850,
  BAD: 550,
  ABSTELL: 180,
};

/** Kleinste lichte Breite, unter der eine Variante verworfen wird. */
export const MIN_BREITE: Readonly<Record<RaumArt, number>> = {
  FLUR: 100,
  WOHNEN: 290,
  WOHNKUECHE: 330,
  SCHLAFEN: 235,
  ZIMMER: 195,
  KUECHE: 170,
  BAD: 145,
  ABSTELL: 70,
};

/** Größte Breite in einer Zeile, damit Bad und Küche nicht zu Sälen werden. */
export const MAX_BREITE: Readonly<Partial<Record<RaumArt, number>>> = { BAD: 230, KUECHE: 340, ABSTELL: 140 };

export const FENSTER_B: Readonly<Record<Baujahrklasse, readonly [number, number]>> = {
  ALTBAU: [110, 130],
  NACHKRIEG: [140, 200],
  MODERN: [150, 220],
  JUNG: [170, 260],
};

/** Größte Fläche in m², darüber wird eine Variante verworfen: Bad und Küche sind keine Säle. */
export const MAX_FLAECHE: Readonly<Partial<Record<RaumArt, number>>> = { BAD: 10, KUECHE: 15 };
