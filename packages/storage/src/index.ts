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
  /**
   * Kennung dieses Speichervorgangs, bei jedem Speichern neu. Wer speichert, nennt die Kennung, auf der er aufbaut; passt
   * sie nicht, hat ein anderer Tab dazwischen geschrieben (B-04). Fehlt bei Ständen aus älteren Versionen.
   */
  revision?: string;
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
    // Nacht 22.12.: Index auf die Revision, damit der Vergleich zwischen Tabs den Spielstand nicht lesen muss.
    this.version(3).stores({ spielstaende: 'slot, gespeichertAm, [slot+revision]' });
  }
}

/** Im Slot liegt ein Stand, auf dem dieses Speichern nicht aufbaut (anderer Tab). Es wurde nichts geschrieben. */
export class KonfliktFehler extends Error {
  override readonly name = 'KonfliktFehler';
  /** Spielmonat des Stands, der im Slot liegt. */
  readonly gespeichertMonat: number;
  constructor(gespeichertMonat: number) {
    super('Im Slot liegt ein Stand aus einem anderen Tab.');
    this.gespeichertMonat = gespeichertMonat;
  }
}

function neueRevision(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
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

export interface SpeicherExtra {
  name?: string;
  keyframes?: readonly Keyframe[];
  rueckblicke?: readonly Rueckblick[];
}

/**
 * Prüfung gegen Schreiben aus einem anderen Tab. `erwartet`: Revision, auf der der Stand aufbaut (`null`: leerer Slot oder
 * Stand ohne Revision); ohne Angabe wird nicht geprüft. Weicht der Slot ab, wirft `speichereSpiel` einen `KonfliktFehler`,
 * oder es legt mit `bewahreAls` den fremden Stand vorher unter diesem Namen als eigenen Spielstand ab.
 */
export interface SpeicherPruefung {
  erwartet?: string | null;
  bewahreAls?: string;
}

/** Schreibt den Slot in einer Transaktion (alles oder nichts) und liefert die neue Revision. */
export async function speichereSpiel(
  slot: Slot,
  stand: Spielstand,
  db: ImmoDb = standardDatenbank(),
  monatsanfang: Spielstand | null = null,
  extra: SpeicherExtra = {},
  pruefung: SpeicherPruefung = {},
): Promise<string> {
  const revision = neueRevision();
  const jetzt = new Date().toISOString();
  const neu: SpeicherEnvelope = { ...envelope(slot, stand, jetzt, monatsanfang, extra), revision };
  await db.transaction('rw', db.spielstaende, async () => {
    if (pruefung.erwartet !== undefined) {
      const ist = await leseRevision(slot, db);
      if (ist.vorhanden && ist.revision !== pruefung.erwartet) {
        const fremd = await db.spielstaende.get(slot);
        if (!pruefung.bewahreAls) throw new KonfliktFehler(fremd?.gespeichertMonat ?? 0);
        if (fremd)
          await db.spielstaende.put({
            ...fremd,
            slot: await naechsterManuellerSlot(db),
            name: pruefung.bewahreAls,
          });
      }
    }
    await db.spielstaende.put(neu);
  });
  return revision;
}

/** Legt den Stand im nächsten freien manuellen Slot ab. Nummer und Schreiben in einer Transaktion, auch bei zwei Tabs. */
export async function speichereNeuenSlot(
  stand: Spielstand,
  db: ImmoDb = standardDatenbank(),
  monatsanfang: Spielstand | null = null,
  extra: SpeicherExtra = {},
): Promise<Slot> {
  return db.transaction('rw', db.spielstaende, async () => {
    const slot = await naechsterManuellerSlot(db);
    await speichereSpiel(slot, stand, db, monatsanfang, extra);
    return slot;
  });
}

/** Revision des Slots über den Index, ohne den Spielstand zu lesen. `null`: Stand ohne Revision (ältere Version). */
export async function leseRevision(
  slot: Slot,
  db: ImmoDb = standardDatenbank(),
): Promise<{ vorhanden: boolean; revision: string | null }> {
  const vorhanden = (await db.spielstaende.where('slot').equals(slot).count()) > 0;
  const schluessel = await db.spielstaende
    .where('[slot+revision]')
    .between([slot, Dexie.minKey], [slot, Dexie.maxKey])
    .keys();
  const treffer = schluessel[0] as unknown as [Slot, string] | undefined;
  return { vorhanden, revision: treffer?.[1] ?? null };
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

/** Wie `ladeSpiel`, dazu die Revision des gelesenen Stands (`null`: leerer Slot oder ohne Revision). */
export async function ladeMitRevision(
  slot: Slot,
  db: ImmoDb = standardDatenbank(),
): Promise<LadeErgebnis & { revision: string | null }> {
  const e = await db.spielstaende.get(slot);
  return { ...pruefeEnvelope(e), revision: e?.revision ?? null };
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
  const nummern = (await db.spielstaende.toCollection().primaryKeys())
    .map((slot) => /^manuell-([0-9]+)$/.exec(slot)?.[1])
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
