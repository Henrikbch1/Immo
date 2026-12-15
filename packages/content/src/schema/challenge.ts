/**
 * Challenge (01 §4, 03 S-33, Z21 T5): kurze Übung mit festem Seed, klarer Aufgabe, Frist, Abschlussbedingung und
 * Musterlösung im Format aus Z18. Inhalt, kein Code; der Kern wertet `abschluss` aus (`challengeErgebnis`).
 */
import { SzenarioId } from '@immo/data';
import type { AbschlussBedingung, ChallengeKern } from '@immo/sim-core';
import { z } from 'zod';
import { LektionId } from './glossar.ts';
import { KapitelId } from './kapitel.ts';
import { Bedingung } from './lernziel.ts';
import { Aktion, Musterloesung } from './musterloesung.ts';

export const ChallengeId = z.string().regex(/^C(10|[1-9])$/, 'Challenge-ID C1 bis C10');

export const ChallengeBedingung = z.union([
  Bedingung,
  z.object({ typ: z.literal('ANSCHLUSS_VEREINBART') }),
  z.object({ typ: z.literal('ZUSAGE_NACH_ABSAGE') }),
  z.object({ typ: z.literal('GUTACHTEN_VORHANDEN') }),
  z.object({ typ: z.literal('KONTO_NIE_NEGATIV') }),
  z.object({ typ: z.literal('OBJEKT_GEHALTEN') }),
]) satisfies z.ZodType<AbschlussBedingung>;

export const Challenge = z.object({
  id: ChallengeId,
  titel: z.string().min(3),
  /** Die Aufgabe in einem Satz (Linter). */
  aufgabe: z.string().min(20).max(200),
  /** Ausgangslage in zwei bis drei Sätzen. */
  lage: z.string().min(20),
  szenario: SzenarioId,
  /** Von bis, in Minuten (01 §4: 10 bis 30). */
  dauerMinuten: z.tuple([z.number().int(), z.number().int()]),
  /** Spielmonate ab Start bis zum Ende der Frist. */
  fristMonate: z.number().int().min(1).max(24),
  /** Startzustand: Musterlösung eines Kapitels und weitere Aktionen, bevor du übernimmst. */
  vorlauf: z
    .object({
      kapitel: KapitelId.optional(),
      aktionen: z.array(Aktion).max(14).default([]),
    })
    .optional(),
  /** Bedingungen mit je einem Satz, woran du den Abschluss erkennst. */
  abschluss: z
    .array(z.object({ text: z.string().min(10), bedingung: ChallengeBedingung }))
    .min(1)
    .max(4),
  ironmanErlaubt: z.boolean(),
  /** Kategorien des Rasters, die für den Vergleich zählen. */
  raster: z
    .array(z.enum(['LIQUIDITAET', 'PRUEFUNG', 'FINANZIERUNG', 'STREUUNG', 'ERTRAG']))
    .min(1)
    .max(5),
  musterloesung: Musterloesung,
  /** Lernverweise: passende Lektionen und Glossarbegriffe. */
  lektionen: z.array(LektionId).max(3),
  begriffe: z.array(z.string().min(2)).max(4),
  quelle: z.object({
    vault: z.array(z.string().min(2)).min(1),
    stand: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});
export type Challenge = z.infer<typeof Challenge>;

/** Die Challenge in der Form, die der Kern auswertet. */
export function kernChallenge(c: Challenge): ChallengeKern {
  return {
    id: c.id,
    szenario: c.szenario,
    fristMonate: c.fristMonate,
    abschluss: c.abschluss.map((a) => a.bedingung),
    ironmanErlaubt: c.ironmanErlaubt,
    raster: c.raster,
  };
}
