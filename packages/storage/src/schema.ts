/**
 * Spielstand-Datei `.immosave` (ADR 0005, research/22 §4.3): Envelope mit zod geprüft. Der Rechenkern kennt zod nicht;
 * hier wird nur die Hülle streng geprüft. Der Inhalt des Spielstands ist über Prüfsumme und Migration abgesichert.
 */
import {
  type Keyframe,
  type MonthIndex,
  pruefsumme,
  type Rueckblick,
  type Spielstand,
  type SpielstandV1,
} from '@immo/sim-core';
import { z } from 'zod';

export const SAVE_FORMAT = 'immo-save';

/** Hülle eines Spielstands: Pflichtfelder, die jede Schema-Version trägt; alles Weitere bleibt unangetastet. */
const StandHuelle = z
  .object({
    meta: z
      .object({ schemaVersion: z.number().int(), rulesVersion: z.string(), seed: z.string() })
      .passthrough(),
    uhr: z.object({ monat: z.number().int() }).passthrough(),
    konten: z.object({}).passthrough(),
    journal: z.array(z.unknown()),
  })
  .passthrough();

/** Anlass eines Checkpoints (Z18); jährliche Keyframes haben keinen. */
const AnlassHuelle = z.object({
  art: z.enum(['ENTSCHEIDUNG', 'JAHRESBEGINN']),
  befehlTyp: z.string().optional(),
  angebotId: z.string().optional(),
});

/** Rückblick auf einen verworfenen Lauf (Z18), liegt neben dem Spielstand. */
const RueckblickHuelle = z.object({
  anlass: AnlassHuelle,
  zielMonat: z.number().int(),
  verworfenBisMonat: z.number().int(),
  kontoCent: z.number().int(),
  befehle: z.record(z.string(), z.number().int()),
});

export const SaveEnvelopeSchema = z.object({
  format: z.literal(SAVE_FORMAT),
  schemaVersion: z.number().int().positive(),
  rulesVersion: z.string().min(1),
  dataVersion: z.string(),
  appVersion: z.string(),
  seed: z.string().min(1),
  snapshot: StandHuelle,
  keyframes: z.array(
    z.object({ monat: z.number().int(), stand: StandHuelle, anlass: AnlassHuelle.optional() }),
  ),
  monatsanfang: StandHuelle.optional(),
  rueckblicke: z.array(RueckblickHuelle).optional(),
  checksum: z.string().regex(/^sha256:[0-9a-f]{64}$/),
});

/** Datei, wie sie gelesen wird: Stände in der Schema-Version der Datei, noch nicht migriert. */
export type RohSaveEnvelope = z.infer<typeof SaveEnvelopeSchema>;

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: number;
  rulesVersion: string;
  /** `Welt.hash` der statischen Daten (leer, wenn das Spiel noch an keine Welt gebunden ist). */
  dataVersion: string;
  appVersion: string;
  seed: string;
  snapshot: Spielstand | SpielstandV1;
  keyframes: Array<{ monat: MonthIndex; stand: Spielstand | SpielstandV1; anlass?: Keyframe['anlass'] }>;
  monatsanfang?: Spielstand | SpielstandV1;
  /** Nur im Lernmodus nach einem Rücksprung; fehlt sonst, damit ältere Dateien ihre Prüfsumme behalten. */
  rueckblicke?: Rueckblick[];
  checksum: `sha256:${string}`;
}

export type ImportGrund = 'FORMAT' | 'PRUEFSUMME' | 'VERSION_NEUER' | 'SCHEMA' | 'MIGRATION' | 'REGELSTAND';

/** Prüfsumme über alles außer sich selbst (Erkennung von Beschädigung, kein Schummelschutz). */
export function pruefsummeVon(
  e: Omit<SaveEnvelope, 'checksum'> | Omit<RohSaveEnvelope, 'checksum'>,
): `sha256:${string}` {
  const {
    format,
    schemaVersion,
    rulesVersion,
    dataVersion,
    appVersion,
    seed,
    snapshot,
    keyframes,
    monatsanfang,
    rueckblicke,
  } = e;
  return `sha256:${pruefsumme({ format, schemaVersion, rulesVersion, dataVersion, appVersion, seed, snapshot, keyframes, monatsanfang: monatsanfang ?? null, ...(rueckblicke && rueckblicke.length > 0 ? { rueckblicke } : {}) })}`;
}

/** Baut den Envelope zu einem Stand (aktuelle Schema-Version) samt Keyframes und Monatsanfang. */
export function baueEnvelope(a: {
  stand: Spielstand;
  keyframes?: readonly Keyframe[];
  monatsanfang?: Spielstand | null;
  rueckblicke?: readonly Rueckblick[];
  appVersion: string;
}): SaveEnvelope {
  const rest = {
    format: SAVE_FORMAT,
    schemaVersion: a.stand.meta.schemaVersion,
    rulesVersion: a.stand.meta.rulesVersion,
    dataVersion: a.stand.meta.weltHash ?? '',
    appVersion: a.appVersion,
    seed: a.stand.meta.seed,
    snapshot: a.stand,
    keyframes: (a.keyframes ?? []).map((k) => ({
      monat: k.monat,
      stand: k.stand,
      ...(k.anlass ? { anlass: k.anlass } : {}),
    })),
    ...(a.monatsanfang && a.monatsanfang !== a.stand ? { monatsanfang: a.monatsanfang } : {}),
    ...(a.rueckblicke && a.rueckblicke.length > 0 ? { rueckblicke: [...a.rueckblicke] } : {}),
  } satisfies Omit<SaveEnvelope, 'checksum'>;
  return { ...rest, checksum: pruefsummeVon(rest) };
}
