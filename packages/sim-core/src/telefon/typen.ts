/** Telefonat mit dem Verkäufer vor dem Termin (Z27 T2): drei Fragen, jede Antwort ist die Aussage einer Partei. */
import type { MonthIndex } from '../kern/kalender.ts';

export const FRAGEN = ['GRUND', 'PREIS', 'MIETE', 'ZUSTAND', 'LAGE'] as const;
export type Frage = (typeof FRAGEN)[number];

/** Zur Miete fragst du nur, wenn laut Exposé jemand wohnt. */
export const fragenZu = (a: { expose: { istMieteCent: number } }): Frage[] =>
  FRAGEN.filter((f) => f !== 'MIETE' || a.expose.istMieteCent > 0);

/** Warum verkauft wird. Kein Satz gehört nur zu einem Motiv. */
export const GRUND_ANTWORTEN = [
  'NEUES_HAUS',
  'UMZUG',
  'ZU_VIEL_ARBEIT',
  'UMSCHICHTEN',
  'FAMILIE',
  'AUSWEICHEND',
] as const;
export type GrundAntwort = (typeof GRUND_ANTWORTEN)[number];

/** Ob am Preis noch etwas zu machen ist. */
export const PREIS_ANTWORTEN = ['SCHNELL', 'VORSCHLAG', 'ANDERE', 'FEST'] as const;
export type PreisAntwort = (typeof PREIS_ANTWORTEN)[number];

export const MIETE_ANTWORTEN = ['PUENKTLICH', 'SPAETER', 'UNSICHER'] as const;
export type MieteAntwort = (typeof MIETE_ANTWORTEN)[number];

export const ZUSTAND_ANTWORTEN = ['NICHTS', 'STEHT_AN', 'UNSICHER'] as const;
export type ZustandAntwort = (typeof ZUSTAND_ANTWORTEN)[number];

export const LAGE_ANTWORTEN = ['RUHIG', 'NORMAL', 'LEBHAFT'] as const;
export type LageAntwort = (typeof LAGE_ANTWORTEN)[number];

export type Antwort =
  | { frage: 'GRUND'; code: GrundAntwort }
  | { frage: 'PREIS'; code: PreisAntwort }
  | { frage: 'MIETE'; code: MieteAntwort }
  | { frage: 'ZUSTAND'; code: ZustandAntwort }
  | { frage: 'LAGE'; code: LageAntwort };

/** Gespeichert wird nur, was du gefragt hast. Die Antworten folgen aus Seed und Angebot. */
export interface TelefonWissen {
  monat: MonthIndex;
  gefragt: Frage[];
}
