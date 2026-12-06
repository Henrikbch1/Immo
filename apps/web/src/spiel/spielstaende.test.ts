import 'fake-indexeddb/auto';
import { anwenden, befehl, monthIndex, neuesSpiel, spielstandHash, weiter } from '@immo/sim-core';
import { ImmoDb, ladeSpiel, listeSlots, speichereSpiel } from '@immo/storage';
import { afterEach, describe, expect, it } from 'vitest';
import {
  dateiname,
  dupliziere,
  exportiereSlot,
  importiereDatei,
  inDenPapierkorb,
  ladeZeilen,
  speichereAls,
  stelleWiederHer,
  tageImPapierkorb,
} from './spielstaende.ts';

const SEED = '00112233445566778899aabbccddeeff';
let n = 0;
const dbs: ImmoDb[] = [];
function neueDb() {
  const db = new ImmoDb(`spielstaende-${n++}`);
  dbs.push(db);
  return db;
}
afterEach(async () => {
  for (const db of dbs.splice(0)) await db.delete();
});

/** Drei Monate gespielt, im laufenden Monat ein Befehl: `anfang` ist der Monatsanfang für Undo. */
function nachDreiMonaten() {
  let s = neuesSpiel({ profilId: 'S1', seed: SEED });
  for (let i = 0; i < 3; i++) s = weiter(s, { typ: 'MONAT' }).stand;
  const anfang = s;
  s = anwenden(s, befehl(s, { typ: 'reserveSchwelleSetzen', betragCent: 123_400 }));
  return { s, anfang };
}

describe('Spielstände (AK-S03-1, AK-S03-2)', () => {
  it('AK-S03-1: Export, Löschen, Import ergibt denselben Zustands-Hash und erhält Undo-Grundlage', async () => {
    const db = neueDb();
    const { s, anfang } = nachDreiMonaten();
    await speichereSpiel('manuell-1', s, db, anfang, { name: 'Test' });
    const blob = await exportiereSlot('manuell-1', db);
    if (!blob) throw new Error('kein Export');
    await db.spielstaende.clear();
    const r = await importiereDatei(blob, 'Zurück', db);
    if (!r.ok) throw new Error(r.grund);
    const geladen = await ladeSpiel(r.slot, db);
    if (!geladen.ok) throw new Error(geladen.grund);
    expect(spielstandHash(geladen.stand)).toBe(spielstandHash(s));
    expect(spielstandHash(geladen.monatsanfang as never)).toBe(spielstandHash(anfang));
    expect(geladen.keyframes ?? []).toEqual([]);
  });

  it('beschädigte Datei wird abgelehnt und lässt die Slots unverändert', async () => {
    const db = neueDb();
    const r = await importiereDatei(new Blob(['kaputt']), 'x', db);
    expect(r).toEqual({ ok: false, grund: 'FORMAT' });
    expect(await listeSlots(db)).toEqual([]);
  });

  it('AK-S03-2: Papierkorb 30 Tage, Wiederherstellen, danach abgelaufen entfernt', async () => {
    const db = neueDb();
    const { s } = nachDreiMonaten();
    const slot = await speichereAls('Vor dem Kauf', s, null, [], db);
    await inDenPapierkorb(slot, db);
    const jetzt = new Date();
    const zeilen = await ladeZeilen(jetzt, db);
    expect(zeilen[0]?.geloeschtAm).not.toBeNull();
    expect(tageImPapierkorb(zeilen[0]?.geloeschtAm as string, jetzt)).toBe(30);
    await stelleWiederHer(slot, db);
    expect((await ladeZeilen(jetzt, db))[0]?.geloeschtAm).toBeNull();
    await inDenPapierkorb(slot, db);
    const spaeter = new Date(jetzt.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(await ladeZeilen(spaeter, db)).toEqual([]);
    expect(await listeSlots(db, { mitGeloeschten: true })).toEqual([]);
  });

  it('Duplizieren legt einen zweiten Stand mit gleichem Hash an; Zeile zeigt Nettovermögen', async () => {
    const db = neueDb();
    const { s } = nachDreiMonaten();
    const slot = await speichereAls('A', s, null, [], db);
    const kopie = await dupliziere(slot, 'Kopie von A', db);
    expect(kopie).not.toBe(slot);
    const zeilen = await ladeZeilen(new Date(), db);
    expect(zeilen).toHaveLength(2);
    expect(new Set(zeilen.map((z) => z.stand?.hash)).size).toBe(1);
    expect(zeilen[0]?.stand?.monat).toBe(monthIndex(2027, 2));
    expect(zeilen[0]?.stand?.nettovermoegenCent).toBe(s.konten.giroCent);
    expect(zeilen[0]?.stand?.hash).toBe(spielstandHash(s));
  });

  it('Dateiname ohne Sonderzeichen', () => {
    expect(dateiname('Vor dem Kauf: Lindenau/Süd')).toBe('Vor-dem-Kauf-Lindenau-Süd.immosave');
    expect(dateiname('???')).toBe('spielstand.immosave');
  });
});
