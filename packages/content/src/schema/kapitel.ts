/** Kapitel des Lernpfads (01 §4.1, 03 S-33): Inhalt, kein Code. Das Szenario liegt in `@immo/data`. */
import { SzenarioId } from '@immo/data';
import { z } from 'zod';
import { LektionId } from './glossar.ts';
import { Lernziel } from './lernziel.ts';
import { Musterloesung } from './musterloesung.ts';

export const KapitelId = z.string().regex(/^K(10|[1-9])$/, 'Kapitel-ID K1 bis K10');

export const Kapitel = z.object({
  id: KapitelId,
  nummer: z.string().regex(/^K(10|[1-9])$/),
  titel: z.string().min(3),
  /** Ein bis zwei Sätze für die Karte im Lernpfad. */
  beschreibung: z.string().min(20),
  lernziele: z.array(Lernziel).min(1).max(2),
  szenario: SzenarioId,
  /** Von bis, in Minuten (01 §4.1: 20 bis 60). */
  dauerMinuten: z.tuple([z.number().int().min(5), z.number().int().max(90)]),
  voraussetzungen: z.array(KapitelId),
  /**
   * Startzustand aus dem Ergebnis eines früheren Kapitels: der Kern spielt dessen Musterlösung vor dem Start ab
   * (gleicher Seed, gleiches Szenario-Profil), damit zum Beispiel K3 mit der Wohnung aus K2 beginnt.
   */
  vorlauf: z.object({ kapitel: KapitelId, wohnungLeer: z.boolean() }).optional(),
  /** Stufe der Modell-Progression (03 §3.11), 1 bis 5. */
  modellStufe: z.number().int().min(1).max(5),
  /** Passende Mikro-Lektionen (Z20, 03 S-35), höchstens vier. */
  lektionen: z.array(LektionId).max(4).optional(),
  musterloesung: Musterloesung,
  debriefFragen: z.array(z.string().min(10)).max(3),
  quelle: z.object({
    vault: z.array(z.string().min(2)).min(1),
    /** Stand der Prüfung gegen den Vault, JJJJ-MM-TT. */
    stand: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    geprueftVon: z.string().optional(),
  }),
});
export type Kapitel = z.infer<typeof Kapitel>;
