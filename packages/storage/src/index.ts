/**
 * Speicher für Spielstände (ADR 0005): IndexedDB über Dexie. Z5: ein Autosave-Slot mit vollständigem Snapshot
 * und Prüfsumme; Keyframes, weitere Slots und Export folgen ab Z8.
 */
import {
  istBekannteSchemaVersion,
  migriere,
  pruefsumme,
  RULES_VERSION,
  type Spielstand,
  type SpielstandV1,
  spielstandHash,
} from '@immo/sim-core';
import { Dexie, type Table } from 'dexie';

export type Slot = 'auto';

export interface SpeicherEnvelope {
  slot: Slot;
  schemaVersion: number;
  rulesVersion: string;
  seed: string;
  /** Spielmonat zum Zeitpunkt des Speicherns (MonthIndex). */
  gespeichertMonat: number;
  /** Echtzeit-Stempel (ISO 8601), nur zur Anzeige; nicht Teil der Prüfsumme. */
  gespeichertAm: string;
  /** Stand in der Version `schemaVersion`; ältere Versionen hebt `migriere` beim Laden an. */
  snapshot: Spielstand | SpielstandV1;
  /** `spielstandHash(snapshot)`. */
  pruefsumme: string;
}

/**
 * SCHEMA: unbekannte Schema-Version (ältere bekannte werden migriert).
 * REGELSTAND: gespeichert mit anderen Regeln (`RULES_VERSION`); Weiterrechnen würde Regeln mischen.
 */
export type LadeGrund = 'PRUEFSUMME' | 'SCHEMA' | 'REGELSTAND' | 'KEIN_SPIEL';
export type LadeErgebnis = { ok: true; stand: Spielstand } | { ok: false; grund: LadeGrund };

export const DB_NAME = 'immo';

export class ImmoDb extends Dexie {
  declare spielstaende: Table<SpeicherEnvelope, Slot>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({ spielstaende: 'slot' });
  }
}

let standardDb: ImmoDb | null = null;

/** Gemeinsame Datenbank der App (lazy, damit der Import ohne IndexedDB nichts öffnet). */
export function standardDatenbank(): ImmoDb {
  standardDb ??= new ImmoDb();
  return standardDb;
}

export function envelope(slot: Slot, stand: Spielstand, gespeichertAm: string): SpeicherEnvelope {
  return {
    slot,
    schemaVersion: stand.meta.schemaVersion,
    rulesVersion: stand.meta.rulesVersion,
    seed: stand.meta.seed,
    gespeichertMonat: stand.uhr.monat,
    gespeichertAm,
    snapshot: stand,
    pruefsumme: spielstandHash(stand),
  };
}

export async function speichereSpiel(
  slot: Slot,
  stand: Spielstand,
  db: ImmoDb = standardDatenbank(),
): Promise<void> {
  await db.spielstaende.put(envelope(slot, stand, new Date().toISOString()));
}

/**
 * Prüft Schema, Regelstand und Prüfsumme eines gelesenen Envelopes (ohne Datenbank, auch für Import nutzbar).
 * Die Prüfsumme gilt für den gespeicherten Stand; danach hebt `migriere` ihn auf die aktuelle Schema-Version.
 */
export function pruefeEnvelope(e: SpeicherEnvelope | undefined): LadeErgebnis {
  if (!e) return { ok: false, grund: 'KEIN_SPIEL' };
  if (!istBekannteSchemaVersion(e.schemaVersion) || e.snapshot?.meta?.schemaVersion !== e.schemaVersion) {
    return { ok: false, grund: 'SCHEMA' };
  }
  if (e.rulesVersion !== RULES_VERSION || e.snapshot.meta.rulesVersion !== RULES_VERSION) {
    return { ok: false, grund: 'REGELSTAND' };
  }
  let hash: string;
  try {
    // Gleiche Rechnung wie `spielstandHash`, aber für jede bekannte Schema-Version.
    hash = pruefsumme(e.snapshot);
  } catch {
    return { ok: false, grund: 'PRUEFSUMME' };
  }
  if (hash !== e.pruefsumme) return { ok: false, grund: 'PRUEFSUMME' };
  try {
    return { ok: true, stand: migriere(e.snapshot) };
  } catch {
    return { ok: false, grund: 'SCHEMA' };
  }
}

export async function ladeSpiel(slot: Slot, db: ImmoDb = standardDatenbank()): Promise<LadeErgebnis> {
  return pruefeEnvelope(await db.spielstaende.get(slot));
}

export async function loescheSpiel(slot: Slot, db: ImmoDb = standardDatenbank()): Promise<void> {
  await db.spielstaende.delete(slot);
}

/** Metadaten des Slots ohne Prüfung (z. B. „Gespeichert im Nov. 2026“). */
export async function spielInfo(
  slot: Slot,
  db: ImmoDb = standardDatenbank(),
): Promise<Omit<SpeicherEnvelope, 'snapshot'> | null> {
  const e = await db.spielstaende.get(slot);
  if (!e) return null;
  const { snapshot: _s, ...rest } = e;
  return rest;
}
