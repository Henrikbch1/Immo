/** Vertrag der Zielvorlagen (Schema). Läuft in den Tests, nicht beim Start der App. */
import { z } from 'zod';

export const ZielVorlage = z.object({
  id: z.string().regex(/^[A-Z0-9_]+$/),
  art: z.enum(['CASHFLOW_MONAT', 'NETTOVERMOEGEN', 'DAVON_LEBEN', 'PRUEFUNGEN', 'STRESSTEST']),
  titel: z.string().min(3),
  /** Ein Satz, woraus die Zahl besteht. */
  text: z.string().min(20),
  /** Vorschlag für den Zielwert (Cent) und den Abstand des Zieldatums vom Spielmonat (Jahre). */
  wertCent: z.number().int().min(0).optional(),
  jahre: z.number().int().min(1).max(30).optional(),
  /** Lernziel: Anzahl (Prüfungen) bzw. 0. */
  anzahl: z.number().int().min(0).optional(),
});
export type ZielVorlage = z.infer<typeof ZielVorlage>;

export const ZielVorlagen = z.object({
  stand: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quelle: z.string().min(5),
  vorlagen: z.array(ZielVorlage).min(1),
});
