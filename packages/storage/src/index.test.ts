import 'fake-indexeddb/auto';
import { neuesSpiel, RULES_VERSION, type Spielstand, spielstandHash, weiter } from '@immo/sim-core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  envelope,
  ImmoDb,
  ladeSpiel,
  loescheSpiel,
  pruefeEnvelope,
  speichereSpiel,
  spielInfo,
} from './index.ts';

const SEED = '00112233445566778899aabbccddeeff';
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
      snapshot: { ...e.snapshot, konten: { giroCent: e.snapshot.konten.giroCent + 100 } },
    });
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'PRUEFSUMME' });
  });

  it('falsche Schema-Version: SCHEMA', () => {
    const s = spiel(0);
    const e = {
      slot: 'auto' as const,
      schemaVersion: 2,
      rulesVersion: s.meta.rulesVersion,
      seed: s.meta.seed,
      gespeichertMonat: s.uhr.monat,
      gespeichertAm: '2026-11-30T00:00:00.000Z',
      snapshot: s,
      pruefsumme: spielstandHash(s),
    };
    expect(pruefeEnvelope(e)).toEqual({ ok: false, grund: 'SCHEMA' });
  });

  it('anderer Regelstand: REGELSTAND statt stillem Weiterrechnen mit neuen Regeln', async () => {
    const s = spiel(0);
    expect(s.meta.rulesVersion).toBe(RULES_VERSION);
    const e = envelope('auto', s, '2026-11-30T00:00:00.000Z');
    expect(pruefeEnvelope(e)).toEqual({ ok: true, stand: s });
    expect(pruefeEnvelope({ ...e, rulesVersion: 'de-2025.9' })).toEqual({ ok: false, grund: 'REGELSTAND' });
    const alt = { ...s, meta: { ...s.meta, rulesVersion: 'de-2025.9' } };
    const db = neueDb();
    await speichereSpiel('auto', alt, db);
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'REGELSTAND' });
  });
});
