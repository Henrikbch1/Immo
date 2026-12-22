import {
  anwenden,
  befehl,
  mitKeyframe,
  neuesSpiel,
  replay,
  SCHEMA_VERSION,
  type Spielstand,
  spielstandHash,
  weiter,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import V1 from '../test/fixtures/saves/v1.json' with { type: 'json' };
import V2 from '../test/fixtures/saves/v2.json' with { type: 'json' };
import V3 from '../test/fixtures/saves/v3.json' with { type: 'json' };
import V4 from '../test/fixtures/saves/v4.json' with { type: 'json' };
import { exportiere, importiere } from './datei.ts';
import { baueEnvelope, pruefsummeVon, type SaveEnvelope } from './schema.ts';

const SEED = '00112233445566778899aabbccddeeff';

function spiel(n: number): { stand: Spielstand; envelope: SaveEnvelope } {
  let s = neuesSpiel({ profilId: 'S1', seed: SEED });
  const keyframes = mitKeyframe([], s);
  let anfang = s;
  for (let i = 0; i < n; i++) {
    anfang = s;
    s = weiter(s, { typ: 'MONAT' }).stand;
  }
  return {
    stand: s,
    envelope: baueEnvelope({ stand: s, keyframes, monatsanfang: anfang, appVersion: 'test' }),
  };
}

const alsBlob = (x: unknown) => new Blob([JSON.stringify(x)]);

describe('.immosave (INV-23)', () => {
  it('Export, dann Import liefert denselben Hash, Keyframes und Monatsanfang', async () => {
    const { stand, envelope } = spiel(3);
    const r = await importiere(await exportiere(envelope));
    if (!r.ok) throw new Error(r.grund);
    expect(spielstandHash(r.e.snapshot as Spielstand)).toBe(spielstandHash(stand));
    expect(r.e.keyframes).toHaveLength(1);
    expect(r.e.monatsanfang).toBeDefined();
    expect(r.e.checksum).toBe(envelope.checksum);
  });

  it('Rückblicke verworfener Läufe überstehen Export und Import (Z18)', async () => {
    const { stand } = spiel(2);
    const rueckblicke = [
      {
        anlass: { art: 'JAHRESBEGINN' as const },
        zielMonat: stand.meta.startMonat,
        verworfenBisMonat: stand.uhr.monat,
        kontoCent: 123_45,
        befehle: { kaufangebot: 1 },
      },
    ];
    const envelope = baueEnvelope({ stand, rueckblicke, appVersion: 'test' });
    const r = await importiere(await exportiere(envelope));
    if (!r.ok) throw new Error(r.grund);
    expect(r.e.rueckblicke).toEqual(rueckblicke);
    // ohne Rückblicke bleibt die Prüfsumme wie bei älteren Dateien
    expect(baueEnvelope({ stand, appVersion: 'test' }).checksum).toBe(
      baueEnvelope({ stand, rueckblicke: [], appVersion: 'test' }).checksum,
    );
  });

  it('Kontakte überstehen Export, Import und Replay ohne Verlust (Netzwerk, 02 §2.7)', async () => {
    const start = neuesSpiel({ profilId: 'S1', seed: SEED });
    const keyframes = mitKeyframe([], start);
    let s = start;
    for (let i = 0; i < 6; i++) {
      if (i % 2 === 0)
        s = anwenden(s, befehl(s, { typ: 'netzwerkPflegen', kontaktId: `BANKBERATER-B${1 + i / 2}` }));
      s = weiter(s, { typ: 'MONAT' }).stand;
    }
    expect(Object.keys(s.netzwerk?.kontakte ?? {})).toHaveLength(3);
    const r = await importiere(await exportiere(baueEnvelope({ stand: s, keyframes, appVersion: 'test' })));
    if (!r.ok) throw new Error(r.grund);
    const snapshot = r.e.snapshot as Spielstand;
    expect(snapshot.netzwerk).toEqual(s.netzwerk);
    expect(spielstandHash(snapshot)).toBe(spielstandHash(s));
    const nach = replay(r.e.keyframes[0]?.stand as Spielstand, snapshot.befehlslog, s.uhr.monat);
    expect(spielstandHash(nach)).toBe(spielstandHash(s));
  });

  it('die Datei ist gzip (Magic Bytes) und kleiner als das JSON', async () => {
    const { envelope } = spiel(1);
    const blob = await exportiere(envelope);
    const kopf = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    expect([kopf[0], kopf[1]]).toEqual([0x1f, 0x8b]);
    expect(blob.size).toBeLessThan(JSON.stringify(envelope).length);
  });

  it('Replay vom Keyframe aus dem Import reproduziert den Hash', async () => {
    const { stand, envelope } = spiel(5);
    const r = await importiere(await exportiere(envelope));
    if (!r.ok) throw new Error(r.grund);
    const k = r.e.keyframes[0];
    if (!k) throw new Error('kein Keyframe');
    const nach = replay(k.stand as Spielstand, (r.e.snapshot as Spielstand).befehlslog, stand.uhr.monat);
    expect(spielstandHash(nach)).toBe(spielstandHash(stand));
  });

  it('Klartext-JSON wird ebenfalls gelesen', async () => {
    const { envelope } = spiel(1);
    expect((await importiere(alsBlob(envelope))).ok).toBe(true);
  });
});

describe('Ablehnungsgründe', () => {
  const { envelope } = spiel(1);
  const kopie = () => JSON.parse(JSON.stringify(envelope));

  it('kein JSON oder falsches Format: FORMAT', async () => {
    expect(await importiere(new Blob(['das ist keine Datei']))).toEqual({ ok: false, grund: 'FORMAT' });
    expect(await importiere(new Blob([new Uint8Array([0x1f, 0x8b, 1, 2, 3])]))).toEqual({
      ok: false,
      grund: 'FORMAT',
    });
    expect(await importiere(alsBlob({ format: 'anderes' }))).toEqual({ ok: false, grund: 'FORMAT' });
  });

  it('fehlende Pflichtfelder: SCHEMA', async () => {
    const e = kopie();
    delete e.snapshot.uhr;
    expect(await importiere(alsBlob(e))).toEqual({ ok: false, grund: 'SCHEMA' });
  });

  it('geänderter Inhalt: PRUEFSUMME', async () => {
    const e = kopie();
    e.snapshot.konten.giroCent += 1;
    expect(await importiere(alsBlob(e))).toEqual({ ok: false, grund: 'PRUEFSUMME' });
  });

  it('neuere Schema-Version: VERSION_NEUER', async () => {
    const e = kopie();
    e.schemaVersion = SCHEMA_VERSION + 1;
    expect(await importiere(alsBlob(e))).toEqual({ ok: false, grund: 'VERSION_NEUER' });
  });

  it('andere Regelversion: REGELSTAND', async () => {
    const e = kopie();
    e.rulesVersion = 'de-1999.1';
    e.checksum = pruefsummeVon(e);
    expect(await importiere(alsBlob(e))).toEqual({ ok: false, grund: 'REGELSTAND' });
  });

  it('Migration scheitert an unvollständigem Inhalt: MIGRATION', async () => {
    const e = kopie();
    e.schemaVersion = 3;
    e.snapshot.meta.schemaVersion = 3;
    delete e.snapshot.objekte;
    e.checksum = pruefsummeVon(e);
    const r = await importiere(alsBlob(e));
    expect(r).toEqual({ ok: false, grund: 'MIGRATION' });
  });

  it('der Aufrufer behält sein Original (Import verändert nichts)', async () => {
    const vorher = JSON.stringify(envelope);
    await importiere(await exportiere(envelope));
    expect(JSON.stringify(envelope)).toBe(vorher);
  });
});

describe('Fixtures v1 bis v4', () => {
  it.each([
    ['v1', V1],
    ['v2', V2],
    ['v3', V3],
    ['v4', V4],
  ])('%s lädt, ist aktuell, gültig und nach 12 Monaten deterministisch', async (_n, fixture) => {
    const r = await importiere(alsBlob(fixture));
    if (!r.ok) throw new Error(`${_n}: ${r.grund}`);
    expect(r.e.schemaVersion).toBe(SCHEMA_VERSION);
    expect((r.e.snapshot as Spielstand).meta.schemaVersion).toBe(SCHEMA_VERSION);
    const lauf = () => {
      let s = r.e.snapshot as Spielstand;
      for (let i = 0; i < 12; i++) s = weiter(s, { typ: 'MONAT' }).stand;
      return spielstandHash(s);
    };
    expect(lauf()).toBe(lauf());
    // Der importierte Envelope ist selbst wieder exportierbar und gleich lesbar.
    const nochmal = await importiere(await exportiere(r.e));
    expect(nochmal.ok && nochmal.e.checksum).toBe(r.e.checksum);
  });
});
