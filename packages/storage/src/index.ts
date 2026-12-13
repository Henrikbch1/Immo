/**
 * Speicher für Spielstände (ADR 0005): IndexedDB über Dexie. Slots `auto` und `manuell-<n>` mit vollständigem
 * Snapshot, Prüfsumme, Keyframes (jährlich) und Name; Löschen ist weich (`geloeschtAm`). Die Datei `.immosave`
 * (Export und Import) steht in `datei.ts`, ihre Hülle in `schema.ts`.
 */
import {
  istBekannteSchemaVersion,
  type Keyframe,
  migriere,
  pruefsumme,
  RULES_VERSION,
  type Rueckblick,
  type Spielstand,
  type SpielstandV1,
  spielstandHash,
} from '@immo/sim-core';
import { Dexie, type Table } from 'dexie';

export type Slot = 'auto' | `manuell-${number}`;

export function istSlot(s: unknown): s is Slot {
  return s === 'auto' || (typeof s === 'string' && /^manuell-[0-9]+$/.test(s));
}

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
  /**
   * Stand zu Beginn des laufenden Monats für Undo (02 §1.10). Optional: Spielstände ohne das Feld bleiben ladbar,
   * dann gibt es erst nach dem nächsten „Weiter“ wieder Undo.
   */
  monatsanfang?: Spielstand | SpielstandV1;
  monatsanfangPruefsumme?: string;
  /** Anzeigename des Slots (frei wählbar bei manuellen Slots). */
  name?: string;
  /** Jährliche Keyframes (Schema wie `snapshot`; je Keyframe wird beim Laden migriert). */
  keyframes?: Array<{ monat: number; stand: Spielstand | SpielstandV1; anlass?: Keyframe['anlass'] }>;
  /** Rückblicke auf verworfene Läufe nach „Zurück zum Entscheidungspunkt“ (Lernmodus, Z18). */
  rueckblicke?: Rueckblick[];
  /** Weich gelöscht (ISO 8601); der Slot erscheint nicht mehr in der Liste, bis er wiederhergestellt wird. */
  geloeschtAm?: string | null;
}

/**
 * SCHEMA: unbekannte Schema-Version (ältere bekannte werden migriert).
 * REGELSTAND: gespeichert mit anderen Regeln (`RULES_VERSION`); Weiterrechnen würde Regeln mischen.
 */
export type LadeGrund = 'PRUEFSUMME' | 'SCHEMA' | 'REGELSTAND' | 'KEIN_SPIEL';
export type LadeErgebnis =
  | {
      ok: true;
      stand: Spielstand;
      monatsanfang?: Spielstand;
      keyframes?: Keyframe[];
      rueckblicke?: Rueckblick[];
    }
  | { ok: false; grund: LadeGrund };

export const DB_NAME = 'immo';

export class ImmoDb extends Dexie {
  declare spielstaende: Table<SpeicherEnvelope, Slot>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({ spielstaende: 'slot' });
    // Z8: manuelle Slots mit Name, Keyframes und weichem Löschen; Index auf den Speicherzeitpunkt für die Liste.
    this.version(2)
      .stores({ spielstaende: 'slot, gespeichertAm' })
      .upgrade((tx) =>
        tx
          .table<SpeicherEnvelope, Slot>('spielstaende')
          .toCollection()
          .modify((e) => {
            e.name ??= e.slot === 'auto' ? 'Autosave' : e.slot;
            e.geloeschtAm ??= null;
          }),
      );
  }
}

let standardDb: ImmoDb | null = null;

/** Gemeinsame Datenbank der App (lazy, damit der Import ohne IndexedDB nichts öffnet). */
export function standardDatenbank(): ImmoDb {
  standardDb ??= new ImmoDb();
  return standardDb;
}

export function envelope(
  slot: Slot,
  stand: Spielstand,
  gespeichertAm: string,
  monatsanfang?: Spielstand | null,
  extra: { name?: string; keyframes?: readonly Keyframe[]; rueckblicke?: readonly Rueckblick[] } = {},
): SpeicherEnvelope {
  return {
    slot,
    schemaVersion: stand.meta.schemaVersion,
    rulesVersion: stand.meta.rulesVersion,
    seed: stand.meta.seed,
    gespeichertMonat: stand.uhr.monat,
    gespeichertAm,
    snapshot: stand,
    pruefsumme: spielstandHash(stand),
    name: extra.name ?? (slot === 'auto' ? 'Autosave' : slot),
    geloeschtAm: null,
    ...(extra.keyframes && extra.keyframes.length > 0
      ? {
          keyframes: extra.keyframes.map((k) => ({
            monat: k.monat as number,
            stand: k.stand,
            ...(k.anlass ? { anlass: k.anlass } : {}),
          })),
        }
      : {}),
    ...(extra.rueckblicke && extra.rueckblicke.length > 0 ? { rueckblicke: [...extra.rueckblicke] } : {}),
    ...(monatsanfang && monatsanfang !== stand
      ? { monatsanfang, monatsanfangPruefsumme: spielstandHash(monatsanfang) }
      : {}),
  };
}

export async function speichereSpiel(
  slot: Slot,
  stand: Spielstand,
  db: ImmoDb = standardDatenbank(),
  monatsanfang: Spielstand | null = null,
  extra: { name?: string; keyframes?: readonly Keyframe[]; rueckblicke?: readonly Rueckblick[] } = {},
): Promise<void> {
  await db.spielstaende.put(envelope(slot, stand, new Date().toISOString(), monatsanfang, extra));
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
    const stand = migriere(e.snapshot);
    const anfang = ladeMonatsanfang(e, stand);
    const keyframes = ladeKeyframes(e, stand);
    return {
      ok: true,
      stand,
      ...(anfang ? { monatsanfang: anfang } : {}),
      ...(keyframes.length > 0 ? { keyframes } : {}),
      ...(e.rueckblicke && e.rueckblicke.length > 0 ? { rueckblicke: e.rueckblicke } : {}),
    };
  } catch {
    return { ok: false, grund: 'SCHEMA' };
  }
}

/** Monatsanfang nur, wenn er unversehrt ist und zu Spiel und Monat des Standes passt; sonst gibt es kein Undo. */
function ladeMonatsanfang(e: SpeicherEnvelope, stand: Spielstand): Spielstand | null {
  if (!e.monatsanfang || e.monatsanfangPruefsumme === undefined) return null;
  try {
    if (pruefsumme(e.monatsanfang) !== e.monatsanfangPruefsumme) return null;
    const anfang = migriere(e.monatsanfang);
    return anfang.meta.seed === stand.meta.seed && anfang.uhr.monat === stand.uhr.monat ? anfang : null;
  } catch {
    return null;
  }
}

/** Keyframes desselben Spiels; beschädigte oder fremde werden ausgelassen (sie sind nur Zusatz zum Snapshot). */
function ladeKeyframes(e: SpeicherEnvelope, stand: Spielstand): Keyframe[] {
  const aus: Keyframe[] = [];
  for (const k of e.keyframes ?? []) {
    try {
      const s = migriere(k.stand);
      if (s.meta.seed === stand.meta.seed && s.uhr.monat === k.monat)
        aus.push({ monat: s.uhr.monat, stand: s, ...(k.anlass ? { anlass: k.anlass } : {}) });
    } catch {
      // Zusatzdaten: ein unlesbarer Keyframe macht den Spielstand nicht unbrauchbar.
    }
  }
  return aus.sort((a, b) => a.monat - b.monat);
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

export interface SlotInfo {
  slot: Slot;
  name: string;
  seed: string;
  gespeichertMonat: number;
  gespeichertAm: string;
  geloeschtAm: string | null;
}

/** Alle Slots, jüngster zuerst; weich gelöschte nur mit `mitGeloeschten`. */
export async function listeSlots(
  db: ImmoDb = standardDatenbank(),
  opts: { mitGeloeschten?: boolean } = {},
): Promise<SlotInfo[]> {
  const alle = await db.spielstaende.toArray();
  return alle
    .filter((e) => opts.mitGeloeschten || !e.geloeschtAm)
    .map((e) => ({
      slot: e.slot,
      name: e.name ?? (e.slot === 'auto' ? 'Autosave' : e.slot),
      seed: e.seed,
      gespeichertMonat: e.gespeichertMonat,
      gespeichertAm: e.gespeichertAm,
      geloeschtAm: e.geloeschtAm ?? null,
    }))
    .sort((a, b) => (a.gespeichertAm < b.gespeichertAm ? 1 : a.gespeichertAm > b.gespeichertAm ? -1 : 0));
}

/** Nächster freier manueller Slot. */
export async function naechsterManuellerSlot(db: ImmoDb = standardDatenbank()): Promise<Slot> {
  const nummern = (await db.spielstaende.toArray())
    .map((e) => /^manuell-([0-9]+)$/.exec(e.slot)?.[1])
    .filter((n): n is string => n !== undefined)
    .map(Number);
  return `manuell-${Math.max(0, ...nummern) + 1}`;
}

/** Setzt `geloeschtAm` (oder nimmt es zurück). Der Spielstand bleibt erhalten, bis `loescheSpiel` ihn entfernt. */
export async function markiereGeloescht(
  slot: Slot,
  geloescht: boolean,
  db: ImmoDb = standardDatenbank(),
): Promise<void> {
  await db.spielstaende.update(slot, { geloeschtAm: geloescht ? new Date().toISOString() : null });
}

export async function benenneSlot(slot: Slot, name: string, db: ImmoDb = standardDatenbank()): Promise<void> {
  await db.spielstaende.update(slot, { name });
}

export * from './datei.ts';
export * from './schema.ts';
