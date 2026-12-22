/**
 * Verwaltung der Spielstände (03 S-03) auf dem Speicher aus `@immo/storage`: manuelle Slots, Laden, Duplizieren,
 * Umbenennen, Export und Import als `.immosave`, weiches Löschen mit Papierkorb. Der laufende Autosave bleibt
 * unberührt, bis ein Slot bewusst geladen wird.
 */
import {
  type Keyframe,
  nettovermoegen,
  pw,
  type Rueckblick,
  type Spielstand,
  spielstandHash,
} from '@immo/sim-core';
import {
  baueEnvelope,
  benenneSlot,
  exportiere,
  type ImmoDb,
  type ImportGrund,
  importiere,
  type LadeGrund,
  ladeSpiel,
  listeSlots,
  loescheSpiel,
  markiereGeloescht,
  naechsterManuellerSlot,
  type Slot,
  type SlotInfo,
  speichereSpiel,
  standardDatenbank,
} from '@immo/storage';
import { BUILD_INFO } from '../buildinfo.ts';
import { weltDerApp } from './welt.ts';

const APP_VERSION = `${BUILD_INFO.sprint}+${BUILD_INFO.commit}`;

export interface SlotZeile extends SlotInfo {
  typ: 'AUTOSAVE' | 'MANUELL';
  /** Liegt der Stand vor, sind die Kennzahlen gesetzt; sonst der Grund, warum er sich nicht lesen lässt. */
  stand: {
    profilId: Spielstand['meta']['profilId'];
    monat: number;
    nettovermoegenCent: number;
    hash: string;
  } | null;
  ladeGrund: Exclude<LadeGrund, 'KEIN_SPIEL'> | null;
}

const TAG_MS = 24 * 60 * 60 * 1000;

/** Verbleibende ganze Tage im Papierkorb; 0 oder weniger heißt abgelaufen. */
export function tageImPapierkorb(geloeschtAm: string, jetzt: Date): number {
  const vergangen = (jetzt.getTime() - new Date(geloeschtAm).getTime()) / TAG_MS;
  return Math.ceil(pw('speicher.papierkorbTage') - vergangen);
}

/** Alle Slots samt Kennzahlen; abgelaufene Papierkorb-Einträge werden dabei endgültig entfernt. */
export async function ladeZeilen(
  jetzt: Date = new Date(),
  db: ImmoDb = standardDatenbank(),
): Promise<SlotZeile[]> {
  const infos = await listeSlots(db, { mitGeloeschten: true });
  const zeilen: SlotZeile[] = [];
  for (const info of infos) {
    if (info.geloeschtAm && tageImPapierkorb(info.geloeschtAm, jetzt) <= 0) {
      await loescheSpiel(info.slot, db);
      continue;
    }
    const r = await ladeSpiel(info.slot, db);
    const typ = info.slot === 'auto' ? 'AUTOSAVE' : 'MANUELL';
    if (r.ok) {
      zeilen.push({
        ...info,
        typ,
        ladeGrund: null,
        stand: {
          profilId: r.stand.meta.profilId,
          monat: r.stand.uhr.monat,
          nettovermoegenCent: nettovermoegen(r.stand, weltDerApp()).wert,
          hash: spielstandHash(r.stand),
        },
      });
    } else
      zeilen.push({ ...info, typ, stand: null, ladeGrund: r.grund === 'KEIN_SPIEL' ? 'SCHEMA' : r.grund });
  }
  return zeilen;
}

export async function speichereAls(
  name: string,
  stand: Spielstand,
  monatsanfang: Spielstand | null,
  keyframes: readonly Keyframe[],
  db: ImmoDb = standardDatenbank(),
  rueckblicke: readonly Rueckblick[] = [],
): Promise<Slot> {
  const slot = await naechsterManuellerSlot(db);
  await speichereSpiel(slot, stand, db, monatsanfang, { name, keyframes, rueckblicke });
  return slot;
}

export async function dupliziere(
  slot: Slot,
  neuerName: string,
  db: ImmoDb = standardDatenbank(),
): Promise<Slot | null> {
  const r = await ladeSpiel(slot, db);
  if (!r.ok) return null;
  const neu = await naechsterManuellerSlot(db);
  await speichereSpiel(neu, r.stand, db, r.monatsanfang ?? null, {
    name: neuerName,
    keyframes: r.keyframes ?? [],
    rueckblicke: r.rueckblicke ?? [],
  });
  return neu;
}

export async function benenne(slot: Slot, name: string, db: ImmoDb = standardDatenbank()): Promise<void> {
  await benenneSlot(slot, name, db);
}

export async function inDenPapierkorb(slot: Slot, db: ImmoDb = standardDatenbank()): Promise<void> {
  await markiereGeloescht(slot, true, db);
}

export async function stelleWiederHer(slot: Slot, db: ImmoDb = standardDatenbank()): Promise<void> {
  await markiereGeloescht(slot, false, db);
}

export async function endgueltigLoeschen(slot: Slot, db: ImmoDb = standardDatenbank()): Promise<void> {
  await loescheSpiel(slot, db);
}

/** Dateiname für den Export: Name des Slots ohne Zeichen, die Dateisysteme nicht mögen. */
export function dateiname(name: string): string {
  const roh = name
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `${roh || 'spielstand'}.immosave`;
}

export async function exportiereSlot(slot: Slot, db: ImmoDb = standardDatenbank()): Promise<Blob | null> {
  const r = await ladeSpiel(slot, db);
  if (!r.ok) return null;
  return exportiere(
    baueEnvelope({
      stand: r.stand,
      keyframes: r.keyframes ?? [],
      monatsanfang: r.monatsanfang ?? null,
      ...(r.rueckblicke ? { rueckblicke: r.rueckblicke } : {}),
      appVersion: APP_VERSION,
    }),
  );
}

/**
 * Das laufende Spiel als Datei, so wie es im Speicher der App liegt (auch wenn der Autosave scheitert). Ohne laufendes
 * Spiel der Autosave-Slot; `null`, wenn es beides nicht gibt.
 */
export async function exportiereLaufendes(
  z: {
    stand: Spielstand | null;
    monatsanfang: Spielstand | null;
    keyframes: readonly Keyframe[];
    rueckblicke: readonly Rueckblick[];
  },
  db: ImmoDb = standardDatenbank(),
): Promise<Blob | null> {
  if (!z.stand) return exportiereSlot('auto', db);
  return exportiere(baueEnvelope({ ...z, stand: z.stand, appVersion: APP_VERSION }));
}

export type ImportErgebnisApp = { ok: true; slot: Slot } | { ok: false; grund: ImportGrund };

/** Liest eine Datei und legt sie als neuen manuellen Slot ab. Das laufende Spiel bleibt unberührt. */
export async function importiereDatei(
  datei: Blob,
  name: string,
  db: ImmoDb = standardDatenbank(),
): Promise<ImportErgebnisApp> {
  const r = await importiere(datei);
  if (!r.ok) return { ok: false, grund: r.grund };
  const stand = r.e.snapshot as Spielstand;
  const slot = await naechsterManuellerSlot(db);
  await speichereSpiel(slot, stand, db, (r.e.monatsanfang as Spielstand | undefined) ?? null, {
    name,
    keyframes: r.e.keyframes.map((k) => ({
      monat: k.monat,
      stand: k.stand as Spielstand,
      ...(k.anlass ? { anlass: k.anlass } : {}),
    })),
    ...(r.e.rueckblicke ? { rueckblicke: r.e.rueckblicke } : {}),
  });
  return { ok: true, slot };
}

/** Lädt einen Slot für `store.ersetzeSpiel`. */
export async function ladeSlot(slot: Slot, db: ImmoDb = standardDatenbank()) {
  return ladeSpiel(slot, db);
}
