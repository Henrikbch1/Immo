/** Zielvorlagen (01 §9, 03 S-37, Z21 T3): Inhalt, kein Code. Die Rechnung liegt im Kern (`wertung/ziele.ts`). */
import { z } from 'zod';
import daten from '../daten/ziele/vorlagen.json' with { type: 'json' };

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

export const ZIEL_VORLAGEN: readonly ZielVorlage[] = ZielVorlagen.parse(daten).vorlagen;
