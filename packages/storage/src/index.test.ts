import 'fake-indexeddb/auto';
import {
  migriere,
  mitCheckpoint,
  mitKeyframe,
  neuesSpiel,
  pruefsumme,
  RULES_VERSION,
  rueckblickAuf,
  SCHEMA_VERSION,
  type Spielstand,
  type SpielstandV1,
  spielstandHash,
  weiter,
} from '@immo/sim-core';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
// Z5-Spielstand (Schema 1) aus sim-core, unverändert seit Z5.
import V1_FIXTURE from '../../sim-core/src/speichern/fixtures/spielstand-v1.json' with { type: 'json' };
import {
  benenneSlot,
  envelope,
  ImmoDb,
  ladeSpiel,
  listeSlots,
  loescheSpiel,
  markiereGeloescht,
  naechsterManuellerSlot,
  pruefeEnvelope,
  type SpeicherEnvelope,
  speichereSpiel,
  spielInfo,
} from './index.ts';

const SEED = '00112233445566778899aabbccddeeff';
const V1 = V1_FIXTURE as unknown as SpielstandV1;

/** Envelope, wie Z5 ihn geschrieben hat (Schema 1). */
function envelopeV1(): SpeicherEnvelope {
  return {
    slot: 'auto',
    schemaVersion: 1,
    rulesVersion: V1.meta.rulesVersion,
    seed: V1.meta.seed,
    gespeichertMonat: V1.uhr.monat,
    gespeichertAm: '2026-11-30T00:00:00.000Z',
    snapshot: V1,
    pruefsumme: pruefsumme(V1),
  };
}
let zaehler = 0;
const offen: ImmoDb[] = [];

function neueDb(): ImmoDb {
  const db = new ImmoDb(`immo-test-${zaehler++}`);
  offen.push(db);
  return db;
}

function spiel(monate: number): Spielstand {
  let s = neuesSpiel({ profilId: 'S4', seed: SEED });
  for (let i = 0; i < monate; i++) s = weiter(s, { typ: 'MONAT' }).stand;
  return s;
}

afterEach(async () => {
  for (const db of offen.splice(0)) await db.delete();
});

describe('Spielstand speichern und laden', () => {
  it('Round-Trip: Hash identisch', async () => {
    const db = neueDb();
    const s = spiel(12);
    await speichereSpiel('auto', s, db);
    const r = await ladeSpiel('auto', db);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(spielstandHash(r.stand)).toBe(spielstandHash(s));
    expect(r.stand).toEqual(s);
    const info = await spielInfo('auto', db);
    expect(info?.gespeichertMonat).toBe(s.uhr.monat);
    expect(info?.pruefsumme).toBe(spielstandHash(s));
    expect(info?.gespeichertAm).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('weiterspielen nach dem Laden ergibt denselben Stand wie ohne Speichern', async () => {
    const db = neueDb();
    await speichereSpiel('auto', spiel(6), db);
    const r = await ladeSpiel('auto', db);
    if (!r.ok) throw new Error(r.grund);
    let s = r.stand;
    for (let i = 0; i < 6; i++) s = weiter(s, { typ: 'MONAT' }).stand;
    expect(spielstandHash(s)).toBe(spielstandHash(spiel(12)));
  });

  it('ohne Spielstand: KEIN_SPIEL; nach Löschen ebenso', async () => {
    const db = neueDb();
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'KEIN_SPIEL' });
    await speichereSpiel('auto', spiel(1), db);
    await loescheSpiel('auto', db);
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'KEIN_SPIEL' });
  });

  it('manipulierte Daten: PRUEFSUMME', async () => {
    const db = neueDb();
    const s = spiel(3);
    await speichereSpiel('auto', s, db);
    const e = await db.spielstaende.get('auto');
    if (!e) throw new Error('fehlt');
    await db.spielstaende.put({
      ...e,
      snapshot: {
        ...e.snapshot,
        konten: { ...e.snapshot.konten, giroCent: e.snapshot.konten.giroCent + 100 },
      },
    });
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'PRUEFSUMME' });
  });

  it('unbekannte Schema-Version: SCHEMA', () => {
    const s = spiel(0);
    expect(s.meta.schemaVersion).toBe(SCHEMA_VERSION);
    const e = {
      slot: 'auto' as const,
      schemaVersion: 99,
      rulesVersion: s.meta.rulesVersion,
      seed: s.meta.seed,
      gespeichertMonat: s.uhr.monat,
      gespeichertAm: '2026-11-30T00:00:00.000Z',
      snapshot: s,
      pruefsumme: spielstandHash(s),
    };
    expect(pruefeEnvelope(e)).toEqual({ ok: false, grund: 'SCHEMA' });
    // Envelope und Snapshot widersprechen sich.
    expect(pruefeEnvelope({ ...e, schemaVersion: 1 })).toEqual({ ok: false, grund: 'SCHEMA' });
  });

  it('Z5-Spielstand (Schema 1) lädt über die Migration und läuft weiter', async () => {
    const db = neueDb();
    await db.spielstaende.put(envelopeV1());
    const r = await ladeSpiel('auto', db);
    if (!r.ok) throw new Error(r.grund);
    expect(r.stand.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(spielstandHash(r.stand)).toBe(spielstandHash(migriere(V1)));
    expect(weiter(r.stand, { typ: 'MONAT' }).stand.uhr.monat).toBe(V1.uhr.monat + 1);
    // Nach erneutem Speichern liegt Schema 2 im Slot.
    await speichereSpiel('auto', r.stand, db);
    expect((await spielInfo('auto', db))?.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('Z5-Spielstand mit manipulierten Daten: PRUEFSUMME vor der Migration', () => {
    const e = envelopeV1();
    const kaputt = { ...e, snapshot: { ...V1, konten: { ...V1.konten, giroCent: V1.konten.giroCent + 1 } } };
    expect(pruefeEnvelope(kaputt)).toEqual({ ok: false, grund: 'PRUEFSUMME' });
  });

  it('anderer Regelstand: REGELSTAND statt stillem Weiterrechnen mit neuen Regeln', async () => {
    const s = spiel(0);
    expect(s.meta.rulesVersion).toBe(RULES_VERSION);
    const e = envelope('auto', s, '2026-11-30T00:00:00.000Z');
    expect(pruefeEnvelope(e)).toEqual({ ok: true, stand: s, gespeichertAm: '2026-11-30T00:00:00.000Z' });
    expect(pruefeEnvelope({ ...e, rulesVersion: 'de-2025.9' })).toEqual({ ok: false, grund: 'REGELSTAND' });
    const alt = { ...s, meta: { ...s.meta, rulesVersion: 'de-2025.9' } };
    const db = neueDb();
    await speichereSpiel('auto', alt, db);
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'REGELSTAND' });
  });
});

describe('Monatsanfang für Undo', () => {
  it('wird mit gespeichert, geprüft und beim Laden zurückgegeben', async () => {
    const db = neueDb();
    const anfang = spiel(1);
    const jetzt = { ...anfang, uhr: { ...anfang.uhr, befehlNr: 1 } };
    await speichereSpiel('auto', jetzt, db, anfang);
    const r = await ladeSpiel('auto', db);
    expect(r.ok && r.monatsanfang && spielstandHash(r.monatsanfang)).toBe(spielstandHash(anfang));
  });

  it('ohne Feld, mit falscher Prüfsumme oder aus einem anderen Monat bleibt der Stand ladbar, aber ohne Monatsanfang', async () => {
    const anfang = spiel(1);
    const jetzt = { ...anfang, uhr: { ...anfang.uhr, befehlNr: 1 } };
    const e = envelope('auto', jetzt, 'x', anfang);
    const { monatsanfang: _m, ...rest } = e;
    const ohne = pruefeEnvelope(rest);
    expect(ohne.ok && ohne.monatsanfang).toBeFalsy();
    const kaputt = pruefeEnvelope({ ...e, monatsanfangPruefsumme: 'abc' });
    expect(kaputt.ok).toBe(true);
    expect(kaputt.ok && kaputt.monatsanfang).toBeFalsy();
    const alt = spiel(0);
    const andererMonat = pruefeEnvelope(envelope('auto', jetzt, 'x', alt));
    expect(andererMonat.ok && andererMonat.monatsanfang).toBeFalsy();
  });
});

describe('Slots, Keyframes und weiches Löschen (Z8)', () => {
  const db = new ImmoDb(`slots-${Math.random()}`);
  afterEach(async () => {
    await db.spielstaende.clear();
  });

  it('Keyframes überstehen Speichern und Laden und werden dem Spiel zugeordnet', async () => {
    let s = neuesSpiel({ profilId: 'S1', seed: SEED });
    const k0 = mitKeyframe([], s);
    s = weiter(s, { typ: 'MONAT' }).stand;
    await speichereSpiel('auto', s, db, null, { keyframes: k0 });
    const r = await ladeSpiel('auto', db);
    if (!r.ok) throw new Error(r.grund);
    expect(r.keyframes?.map((k) => k.monat)).toEqual([k0[0]?.monat]);
    expect(spielstandHash(r.keyframes?.[0]?.stand as never)).toBe(spielstandHash(k0[0]?.stand as never));
  });

  it('Checkpoints behalten ihren Anlass, Rückblicke werden mitgespeichert (Z18)', async () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED, hilfestufe: 1 });
    const kf = mitCheckpoint(mitKeyframe([], s), s, {
      art: 'ENTSCHEIDUNG',
      befehlTyp: 'beurkunden',
      angebotId: 'A1',
    });
    const rueck = [
      rueckblickAuf(weiter(s, { typ: 'MONAT' }).stand, kf[1] as NonNullable<(typeof kf)[number]>),
    ];
    await speichereSpiel('auto', s, db, null, { keyframes: kf, rueckblicke: rueck });
    const r = await ladeSpiel('auto', db);
    if (!r.ok) throw new Error(r.grund);
    expect(r.keyframes?.map((k) => k.anlass)).toEqual([
      undefined,
      { art: 'ENTSCHEIDUNG', befehlTyp: 'beurkunden', angebotId: 'A1' },
    ]);
    expect(r.rueckblicke).toEqual(rueck);
  });

  it('manuelle Slots mit Name, Liste jüngster zuerst, weiches Löschen und Wiederherstellen', async () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    expect(await naechsterManuellerSlot(db)).toBe('manuell-1');
    await speichereSpiel('auto', s, db);
    await speichereSpiel('manuell-1', s, db, null, { name: 'Vor dem Kauf' });
    expect(await naechsterManuellerSlot(db)).toBe('manuell-2');
    expect((await listeSlots(db)).map((i) => i.name).sort()).toEqual(['Autosave', 'Vor dem Kauf']);
    await markiereGeloescht('manuell-1', true, db);
    expect((await listeSlots(db)).map((i) => i.slot)).toEqual(['auto']);
    expect((await listeSlots(db, { mitGeloeschten: true })).map((i) => i.slot).sort()).toEqual([
      'auto',
      'manuell-1',
    ]);
    await markiereGeloescht('manuell-1', false, db);
    await benenneSlot('manuell-1', 'Neuer Name', db);
    expect((await listeSlots(db)).find((i) => i.slot === 'manuell-1')?.name).toBe('Neuer Name');
    expect((await ladeSpiel('manuell-1', db)).ok).toBe(true);
  });

  it('Upgrade von Version 1: der Autosave bleibt lesbar und bekommt einen Namen', async () => {
    const name = `upgrade-${Math.random()}`;
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    const alt = new Dexie(name);
    alt.version(1).stores({ spielstaende: 'slot' });
    const {
      name: _n,
      geloeschtAm: _g,
      keyframes: _k,
      ...ohneNeues
    } = envelope('auto', s, '2026-11-30T00:00:00.000Z');
    await alt.table('spielstaende').put(ohneNeues);
    alt.close();
    const neu = new ImmoDb(name);
    const liste = await listeSlots(neu);
    expect(liste.map((i) => i.name)).toEqual(['Autosave']);
    expect((await ladeSpiel('auto', neu)).ok).toBe(true);
  });
});
