/**
 * Auswertung eines historischen Szenarios (Z19 T5, 01 §4 „Was hätten Profis getan?“): Lernziele, Lehren aus belegten
 * Fallstudien und Datenreihen, jeweils mit Quelle, als Muster formuliert und nicht als Empfehlung. Dazu Datenstand und
 * Vereinfachungen. Inhalt, kein Code.
 */
import { SzenarioId } from '@immo/data';
import { z } from 'zod';
import { Lernziel } from './lernziel.ts';

export const Lehre = z.object({
  titel: z.string().min(5),
  text: z.string().min(40),
  /** Belegt aus einer Datenreihe (Werte im Text), aus einer Fallstudie (Zitat oder Zusammenfassung) oder beidem. */
  art: z.enum(['DATEN', 'FALLSTUDIE', 'DATEN_UND_FALLSTUDIE']),
  quellen: z.array(z.string().min(5)).min(1),
});

export const Auswertung = z.object({
  szenario: SzenarioId,
  /** Kurzer Absatz zur Marktphase des Szenarios. */
  phase: z.string().min(40),
  lernziele: z.array(Lernziel).min(1).max(2),
  lehren: z.array(Lehre).min(2).max(6),
  vereinfachungen: z.array(z.string().min(10)).min(1),
  debriefFragen: z.array(z.string().min(10)).max(3),
  quelle: z.object({
    stand: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    geprueftVon: z.string().optional(),
  }),
});
export type Auswertung = z.infer<typeof Auswertung>;
export type Lehre = z.infer<typeof Lehre>;
