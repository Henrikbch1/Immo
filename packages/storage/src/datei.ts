/**
 * Export und Import der Spielstand-Datei `.immosave` (JSON, gzip). Der Import ändert nichts am Bestehenden: er liefert
 * entweder einen geprüften, auf die aktuelle Schema-Version gehobenen Envelope oder den Grund der Ablehnung.
 */
import {
  istBekannteSchemaVersion,
  type Keyframe,
  migriere,
  RULES_VERSION,
  SCHEMA_VERSION,
  type Spielstand,
} from '@immo/sim-core';
import {
  type ImportGrund,
  pruefsummeVon,
  SAVE_FORMAT,
  type SaveEnvelope,
  SaveEnvelopeSchema,
} from './schema.ts';

export const DATEI_ENDUNG = '.immosave';

async function strom(quelle: Blob, wandler: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const antwort = new Response(
    quelle.stream().pipeThrough(wandler as unknown as ReadableWritablePair<Uint8Array, Uint8Array>),
  );
  return new Uint8Array(await antwort.arrayBuffer());
}

/** JSON → gzip → Blob. */
export async function exportiere(e: SaveEnvelope): Promise<Blob> {
  const roh = new Blob([JSON.stringify(e)]);
  const zip = await strom(roh, new CompressionStream('gzip'));
  return new Blob([zip as BlobPart], { type: 'application/gzip' });
}

async function leseText(datei: Blob): Promise<string> {
  const kopf = new Uint8Array(await datei.slice(0, 2).arrayBuffer());
  const gezippt = kopf[0] === 0x1f && kopf[1] === 0x8b;
  const bytes = gezippt
    ? await strom(datei, new DecompressionStream('gzip'))
    : new Uint8Array(await datei.arrayBuffer());
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export type ImportErgebnis = { ok: true; e: SaveEnvelope } | { ok: false; grund: ImportGrund };

/** Migriert einen Stand oder wirft. */
function hebe(roh: unknown): Spielstand {
  return migriere(roh);
}

export async function importiere(datei: Blob): Promise<ImportErgebnis> {
  let json: unknown;
  try {
    json = JSON.parse(await leseText(datei));
  } catch {
    return { ok: false, grund: 'FORMAT' };
  }
  if (typeof json !== 'object' || json === null || (json as { format?: unknown }).format !== SAVE_FORMAT)
    return { ok: false, grund: 'FORMAT' };
  const version = (json as { schemaVersion?: unknown }).schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION) return { ok: false, grund: 'VERSION_NEUER' };
  const geparst = SaveEnvelopeSchema.safeParse(json);
  if (!geparst.success) return { ok: false, grund: 'SCHEMA' };
  const roh = geparst.data;
  if (pruefsummeVon(roh) !== roh.checksum) return { ok: false, grund: 'PRUEFSUMME' };
  if (roh.rulesVersion !== RULES_VERSION) return { ok: false, grund: 'REGELSTAND' };
  if (!istBekannteSchemaVersion(roh.schemaVersion)) return { ok: false, grund: 'MIGRATION' };
  try {
    const snapshot = hebe(roh.snapshot);
    const keyframes = roh.keyframes.map(
      (k): Keyframe => ({
        monat: k.monat as Keyframe['monat'],
        stand: hebe(k.stand),
        ...(k.anlass ? { anlass: k.anlass as NonNullable<Keyframe['anlass']> } : {}),
      }),
    );
    const monatsanfang = roh.monatsanfang ? hebe(roh.monatsanfang) : undefined;
    const ohnePruefsumme = {
      format: SAVE_FORMAT,
      schemaVersion: SCHEMA_VERSION,
      rulesVersion: roh.rulesVersion,
      dataVersion: roh.dataVersion,
      appVersion: roh.appVersion,
      seed: roh.seed,
      snapshot,
      keyframes,
      ...(monatsanfang ? { monatsanfang } : {}),
      ...(roh.rueckblicke && roh.rueckblicke.length > 0
        ? { rueckblicke: roh.rueckblicke as NonNullable<SaveEnvelope['rueckblicke']> }
        : {}),
    } satisfies Omit<SaveEnvelope, 'checksum'>;
    // Die Prüfsumme gehört zum (migrierten) Inhalt; die der Datei hat oben schon ihren Zweck erfüllt.
    const e: SaveEnvelope = { ...ohnePruefsumme, checksum: pruefsummeVon(ohnePruefsumme) };
    return { ok: true, e };
  } catch {
    return { ok: false, grund: 'MIGRATION' };
  }
}
