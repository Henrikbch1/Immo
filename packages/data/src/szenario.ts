/**
 * Szenario-Dateiformat (02 §2.1, Z18 T1): `szenarien/<id>.json`. Ein Szenario beschreibt Start, Markt, Regeln und
 * Sichtbarkeit eines Spiels; Overrides sind Daten, kein Code (Leitplanke 7). Der Kern bekommt das geprüfte Objekt
 * und führt keine I/O aus. Ein Szenario ohne `seedFix` erhält den Spiel-Seed.
 */
import { z } from 'zod';

export const LernzielId = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]{2,39}$/, 'Lernziel-ID in GROSSBUCHSTABEN, 3 bis 40 Zeichen');
export const SzenarioId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,39}$/, 'Szenario-ID in Kleinbuchstaben und Bindestrichen');
export const Monat = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Monat als JJJJ-MM');

const MakroVar = z.enum(['bauzins10', 'vpiRate', 'preisIdx', 'mietIdx']);

export const SzenarioOverride = z.object({
  var: MakroVar,
  op: z.enum(['SET', 'ADD', 'MUL']),
  wert: z.number().int(),
  ab: Monat,
  dauer: z.number().int().min(1),
  abklingBp: z.number().int().min(0).max(10_000),
});

export const SzenarioSchock = z.object({
  typ: z.enum(['ZINSSCHOCK', 'PREISKORREKTUR', 'INFLATIONSSCHUB']),
  ab: Monat,
  staerkeBp: z.number().int().optional(),
});

/** Rechtsbereiche, für die ein historisches Szenario einen Jahrgang braucht (02 §2.14, Z19 T3). */
export const RegelBereich = z.enum(['GREST', 'EST_TARIF', 'AFA', 'MIETRECHT', 'BANKPROFIL']);

/**
 * Ausdrücklich erklärter Ersatz für einen fehlenden historischen Rechtsstand (Z19): nie still, immer mit Lücke und Text.
 * Ohne Eintrag startet ein historisches Szenario mit Lücke nicht.
 */
export const RegelErsatz = z.object({
  bereich: RegelBereich,
  durch: z.string().regex(/^DE-\d{4}$/),
  luecke: z.string().regex(/^LR-\d{2,3}$/),
  text: z.string().min(10),
});

export const Szenario = z.object({
  id: SzenarioId,
  schema: z.literal(1),
  titel: z.string().min(3),
  lernziele: z.array(LernzielId).min(1).max(2),
  start: Monat,
  ende: Monat,
  modus: z.enum(['HISTORISCH', 'MODELL', 'GEMISCHT']),
  makro: z.object({
    replayBis: Monat.optional(),
    regimeStart: z.enum(['NORMAL', 'BOOM', 'STRESS']).optional(),
    overrides: z.array(SzenarioOverride).default([]),
    schocks: z.array(SzenarioSchock).default([]),
  }),
  regeln: z.object({
    jahrgangStart: z.string().regex(/^DE-\d{4}$/),
    politik: z.array(z.string()).default([]),
    ersatz: z.array(RegelErsatz).default([]),
  }),
  startprofil: z.enum(['S1', 'S2', 'S3', 'S4', 'S5', 'S6']),
  bank: z.enum(['A', 'B', 'AUTO']),
  ereignisse: z.object({
    filter: z.array(z.string()).default([]),
    dichte: z.enum(['NIEDRIG', 'NORMAL', 'HOCH']),
  }),
  sichtbarkeit: z.object({ blindmodus: z.boolean() }),
  /** Hilfestufe des Spiels (03 §0.5): 1 Lernmodus. Ohne Angabe gilt die Vorgabe des Spiels. */
  hilfestufe: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /** Z21: Szenario-Bewertung (02 §2.18): welche Kategorien des Rasters zählen; ohne Angabe alle fünf. */
  bewertung: z
    .object({
      raster: z
        .array(z.enum(['LIQUIDITAET', 'PRUEFUNG', 'FINANZIERUNG', 'STREUUNG', 'ERTRAG']))
        .min(1)
        .max(5),
    })
    .optional(),
  /** Fester Seed (128 Bit, hex) für Kapitel mit festem Markt, etwa K2. */
  seedFix: z
    .string()
    .regex(/^[0-9a-f]{32}$/, 'Seed als 32 Hexzeichen')
    .optional(),
});
export type Szenario = z.infer<typeof Szenario>;

export class SzenarioDateiFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Szenario verletzt den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'SzenarioDateiFehler';
    this.meldungen = meldungen;
  }
}

/** Prüft eine Szenario-Datei und wirft `SzenarioDateiFehler` mit klaren Meldungen (Pfad: Meldung). */
export function ladeSzenario(roh: unknown): Szenario {
  const r = Szenario.safeParse(roh);
  if (r.success) {
    if (r.data.ende < r.data.start) throw new SzenarioDateiFehler(['ende: liegt vor dem Start']);
    return r.data;
  }
  throw new SzenarioDateiFehler(r.error.issues.map((x) => `${x.path.join('.') || '(Datei)'}: ${x.message}`));
}
