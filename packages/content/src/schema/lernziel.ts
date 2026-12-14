/** Lernziel (01 §11, 03 S-33): Text für die Oberfläche und die Bedingung, die der Kern über den Spielstand auswertet. */
import type { Lernziel as KernLernziel, LernzielBedingung } from '@immo/sim-core';
import { z } from 'zod';

export const Bedingung = z.discriminatedUnion('typ', [
  z.object({ typ: z.literal('LEBENSHALTUNG_GESETZT') }),
  z.object({ typ: z.literal('KREDITANTRAG_BEANTWORTET') }),
  z.object({ typ: z.literal('OBJEKT_ERWORBEN'), min: z.number().int().min(1) }),
  z.object({ typ: z.literal('DARLEHEN_AUSGEZAHLT') }),
  z.object({ typ: z.literal('MIETVERTRAG_AKTIV') }),
  z.object({ typ: z.literal('KAUTION_HINTERLEGT') }),
  z.object({ typ: z.literal('PRUEFSCHRITTE_VOR_KAUF') }),
  z.object({ typ: z.literal('ZINSBINDUNG_MIN'), jahre: z.number().int().min(5).max(30) }),
  z.object({ typ: z.literal('NKA_ZUGEGANGEN') }),
  z.object({ typ: z.literal('STEUERBESCHEID_ERHALTEN') }),
  z.object({ typ: z.literal('MIETERHOEHUNG'), stand: z.enum(['VERLANGT', 'WIRKSAM']) }),
]) satisfies z.ZodType<LernzielBedingung>;

export const Lernziel = z.object({
  id: z.string().regex(/^[A-Z][A-Z0-9_]{2,39}$/),
  /** Kurzform für Kopf und Karte, zum Beispiel „Haushaltsplan verstehen“. */
  titel: z.string().min(3),
  /** Ein Satz in du-Anrede: woran du erkennst, dass du es geschafft hast. */
  text: z.string().min(10),
  bedingung: Bedingung,
  /** Sorgfaltsziele dürfen Prüfschritte zählen, alle anderen Ziele nicht. */
  sorgfalt: z.boolean(),
});
export type Lernziel = z.infer<typeof Lernziel>;

/** Das Ziel in der Form, die der Kern auswertet. */
export function kernLernziel(z: Lernziel): KernLernziel {
  return { id: z.id, bedingung: z.bedingung, sorgfalt: z.sorgfalt };
}
