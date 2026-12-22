import 'fake-indexeddb/auto';
import {
  type Keyframe,
  mitCheckpoint,
  mitKeyframe,
  neuesSpiel,
  SCHEMA_VERSION,
  type Spielstand,
  spielstandHash,
  weiter,
} from '@immo/sim-core';
import { Dexie, type Table } from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import V1 from '../test/fixtures/saves/v1.json' with { type: 'json' };
import V4 from '../test/fixtures/saves/v4.json' with { type: 'json' };
import { exportiere, importiere } from './datei.ts';
import {
  baueEnvelope,
  envelope,
  ImmoDb,
  KonfliktFehler,
  ladeMitRevision,
  ladeSpiel,
  loescheSpiel,
  type SpeicherEnvelope,
  speichereNeuenSlot,
  speichereSpiel,
} from './index.ts';

const SEED = '00112233445566778899aabbccddeeff';
let nr = 0;
const offen: Dexie[] = [];

function neueDb(name = `teile-${nr++}`): ImmoDb {
  const db = new ImmoDb(name);
  offen.push(db);
  return db;
}
afterEach(async () => {
  vi.restoreAllMocks();
  for (const db of offen.splice(0)) await db.delete();
});

/** Spielt wie die App: jährliche Keyframes, dazu ein Checkpoint (gleicher Stand wie ein Keyframe). */
function gespielt(monate: number): { stand: Spielstand; keyframes: readonly Keyframe[] } {
  let stand = neuesSpiel({ profilId: 'S1', seed: SEED, hilfestufe: 1 });
  let keyframes = mitKeyframe([], stand);
  keyframes = mitCheckpoint(keyframes, stand, { art: 'ENTSCHEIDUNG', befehlTyp: 'beurkunden' });
  for (let i = 0; i < monate; i++) {
    stand = weiter(stand, { typ: 'MONAT' }).stand;
    keyframes = mitKeyframe(keyframes, stand);
  }
  return { stand, keyframes };
}
const mitBefehl = (s: Spielstand): Spielstand => ({ ...s, uhr: { ...s.uhr, befehlNr: s.uhr.befehlNr + 1 } });
const kf = (liste: readonly Keyframe[] | undefined) =>
  (liste ?? []).map((k) => [k.monat, k.anlass, spielstandHash(k.stand)]);
const ids = async (db: ImmoDb) =>
  (await db.teile.toCollection().primaryKeys()).map((k) => k.join('/')).sort();

async function lade(db: ImmoDb, slot: 'auto' | `manuell-${number}` = 'auto') {
  const r = await ladeSpiel(slot, db);
  if (!r.ok) throw new Error(r.grund);
  return r;
}

/** Die Datenbank, wie Version 2 der App sie kennt (vor dieser Nacht). */
class AltDb extends Dexie {
  declare spielstaende: Table<SpeicherEnvelope, string>;
  constructor(name: string) {
    super(name);
    offen.push(this);
    this.version(1).stores({ spielstaende: 'slot' });
    this.version(2).stores({ spielstaende: 'slot, gespeichertAm' });
  }
}

describe('Keyframes und Monatsanfang in eigenen Zeilen (P-01)', () => {
  it('Speichern und Laden: Stand, Monatsanfang, Keyframes und Anlässe vollständig', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(30);
    await speichereSpiel('auto', mitBefehl(stand), db, stand, { keyframes });
    const r = await lade(db);
    expect(r.stand).toEqual(mitBefehl(stand));
    expect(r.monatsanfang && spielstandHash(r.monatsanfang)).toBe(spielstandHash(stand));
    expect(kf(r.keyframes)).toEqual(kf(keyframes));
    expect(r.keyframes?.map((k) => k.stand.journal)).toEqual(keyframes.map((k) => k.stand.journal));
  });

  it('die Zeile enthält weder Keyframes noch Journalkopien; gleiche Stände liegen nur einmal da', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(30);
    await speichereSpiel('auto', stand, db, null, { keyframes });
    const zeile = await db.spielstaende.get('auto');
    expect(zeile?.keyframes).toBeUndefined();
    expect(zeile?.monatsanfang).toBeUndefined();
    // Start (zugleich Checkpoint), nach 12 und nach 24 Monaten
    expect(keyframes).toHaveLength(4);
    const teile = await db.teile.toArray();
    expect(teile).toHaveLength(3);
    for (const t of teile) expect(t.stand.journal).toEqual([]);
  });

  it('weiteres Speichern schreibt keine vorhandenen Teile neu, auch nach dem Laden nicht', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(14);
    await speichereSpiel('auto', stand, db, null, { keyframes });
    const schreibt = vi.spyOn(db.teile, 'bulkPut');
    const weiterer = weiter(stand, { typ: 'MONAT' }).stand;
    await speichereSpiel('auto', weiterer, db, null, { keyframes });
    expect(schreibt).not.toHaveBeenCalled();
    const r = await lade(db);
    await speichereSpiel('auto', weiter(r.stand, { typ: 'MONAT' }).stand, db, null, {
      keyframes: r.keyframes ?? [],
    });
    expect(schreibt).not.toHaveBeenCalled();
    expect(kf((await lade(db)).keyframes)).toEqual(kf(keyframes));
  });

  it('Teile, die niemand mehr braucht, verschwinden (Rücksprung, neues Spiel, Löschen)', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(26);
    await speichereSpiel('auto', stand, db, null, { keyframes });
    expect(await ids(db)).toHaveLength(3);
    const erster = keyframes[0] as Keyframe;
    await speichereSpiel('auto', erster.stand, db, null, { keyframes: [erster] });
    expect(await ids(db)).toHaveLength(1);
    expect(kf((await lade(db)).keyframes)).toEqual(kf([erster]));
    await loescheSpiel('auto', db);
    expect(await ids(db)).toEqual([]);
  });

  it('gehört das Journal eines Keyframes nicht zum Snapshot, liegt er vollständig da', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(14);
    // wie nach einem Import: gleicher Inhalt, aber eigene Objekte; und ein Snapshot mit kürzerem Journal
    const kopie = JSON.parse(JSON.stringify(keyframes)) as Keyframe[];
    await speichereSpiel('auto', stand, db, null, { keyframes: kopie });
    expect(kf((await lade(db)).keyframes)).toEqual(kf(keyframes));
    const kurz = neuesSpiel({ profilId: 'S1', seed: SEED, hilfestufe: 1 });
    await speichereSpiel('auto', kurz, db, null, { keyframes });
    expect(kf((await lade(db)).keyframes)).toEqual(kf(keyframes));
  });

  it('jeder Slot hat seine eigenen Teile', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(13);
    await speichereSpiel('auto', stand, db, null, { keyframes });
    const slot = await speichereNeuenSlot(stand, db, null, { name: 'Kopie', keyframes });
    await loescheSpiel('auto', db);
    expect(kf((await lade(db, slot as 'manuell-1')).keyframes)).toEqual(kf(keyframes));
  });

  it('ein fehlendes Teil kostet nur diesen Keyframe, nicht den Spielstand', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(26);
    await speichereSpiel('auto', stand, db, null, { keyframes });
    const letzter = keyframes.at(-1) as Keyframe;
    await db.teile
      .where('slot')
      .equals('auto')
      .filter((t) => t.stand.uhr.monat === letzter.monat)
      .delete();
    const r = await lade(db);
    expect(spielstandHash(r.stand)).toBe(spielstandHash(stand));
    expect(kf(r.keyframes)).toEqual(kf(keyframes.slice(0, -1)));
  });
});

describe('Abbruch mitten im Schreiben', () => {
  it.each(['spielstaende', 'teile'] as const)(
    'scheitert ein Schritt (%s), bleibt der vorige Stand vollständig',
    async (tabelle) => {
      const db = neueDb();
      const { stand, keyframes } = gespielt(13);
      await speichereSpiel('auto', stand, db, null, { keyframes });
      const vorher = await lade(db);
      const teileVorher = await ids(db);

      let neu = stand;
      for (let i = 0; i < 12; i++) neu = weiter(neu, { typ: 'MONAT' }).stand;
      // Nur der neueste Keyframe bleibt: neue Teile kommen dazu, alte fallen weg.
      const neueKf = [{ monat: neu.uhr.monat, stand: neu }];
      if (tabelle === 'spielstaende')
        vi.spyOn(db.spielstaende, 'put').mockImplementation(() => {
          throw new Error('Speicher voll');
        });
      else
        vi.spyOn(db.teile, 'bulkDelete').mockImplementation(() => {
          throw new Error('Speicher voll');
        });
      await expect(speichereSpiel('auto', neu, db, null, { keyframes: neueKf })).rejects.toThrow(
        'Speicher voll',
      );
      vi.restoreAllMocks();

      expect(await ids(db)).toEqual(teileVorher);
      const danach = await lade(db);
      expect(spielstandHash(danach.stand)).toBe(spielstandHash(vorher.stand));
      expect(kf(danach.keyframes)).toEqual(kf(keyframes));
    },
  );

  it('ein Konflikt mit einem anderen Tab ändert auch die Teile nicht; Bewahren nimmt sie mit', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(13);
    await speichereSpiel('auto', mitBefehl(stand), db, stand, { keyframes });
    const vorher = await ids(db);
    const fremd = neuesSpiel({ profilId: 'S2', seed: SEED });
    await expect(speichereSpiel('auto', fremd, db, null, {}, { erwartet: 'x' })).rejects.toThrow(
      KonfliktFehler,
    );
    expect(await ids(db)).toEqual(vorher);
    await speichereSpiel('auto', fremd, db, null, {}, { erwartet: 'x', bewahreAls: 'Anderer Tab' });
    const bewahrt = await lade(db, 'manuell-1');
    expect(kf(bewahrt.keyframes)).toEqual(kf(keyframes));
    expect(bewahrt.monatsanfang && spielstandHash(bewahrt.monatsanfang)).toBe(spielstandHash(stand));
    expect((await lade(db)).stand.meta.profilId).toBe('S2');
  });
});

describe('Alte Datenbank und Rückweg', () => {
  it('Zeilen aus Version 2 (alles in der Zeile) laden unverändert und werden beim Speichern umgestellt', async () => {
    const name = `alt-${nr++}`;
    const alt = new AltDb(name);
    const { stand, keyframes } = gespielt(26);
    await alt.spielstaende.put(
      envelope('auto', mitBefehl(stand), '2026-12-01T00:00:00.000Z', stand, { keyframes }),
    );
    await alt.spielstaende.put(
      envelope('manuell-1', stand, '2026-12-01T00:00:00.000Z', null, { name: 'Alt', keyframes }),
    );
    const roh = await alt.spielstaende.get('auto');
    alt.close();

    const db = neueDb(name);
    // Das Öffnen allein ändert keine Zeile.
    expect(await db.spielstaende.get('auto')).toEqual(roh);
    const r = await ladeMitRevision('auto', db);
    if (!r.ok) throw new Error(r.grund);
    expect(r.revision).toBeNull();
    expect(kf(r.keyframes)).toEqual(kf(keyframes));
    expect(r.monatsanfang && spielstandHash(r.monatsanfang)).toBe(spielstandHash(stand));

    const danach = weiter(r.stand, { typ: 'MONAT' }).stand;
    await speichereSpiel('auto', danach, db, null, { keyframes: r.keyframes ?? [] }, { erwartet: null });
    const neu = await lade(db);
    expect(spielstandHash(neu.stand)).toBe(spielstandHash(danach));
    expect(kf(neu.keyframes)).toEqual(kf(keyframes));
    expect(kf((await lade(db, 'manuell-1')).keyframes)).toEqual(kf(keyframes));
  });

  it.each([
    ['v1', V1],
    ['v4', V4],
  ])(
    'Keyframes in altem Schema (%s) werden beim Laden gehoben und danach in aktueller Form abgelegt',
    async (_n, datei) => {
      const db = neueDb();
      const f = datei as unknown as {
        snapshot: SpeicherEnvelope['snapshot'];
        keyframes: SpeicherEnvelope['keyframes'];
      };
      const { pruefsumme } = await import('@immo/sim-core');
      const monat = f.snapshot.uhr.monat;
      await db.spielstaende.put({
        slot: 'auto',
        schemaVersion: f.snapshot.meta.schemaVersion,
        rulesVersion: f.snapshot.meta.rulesVersion,
        seed: f.snapshot.meta.seed,
        gespeichertMonat: monat,
        gespeichertAm: '2026-12-01T00:00:00.000Z',
        snapshot: f.snapshot,
        pruefsumme: pruefsumme(f.snapshot),
        keyframes: [{ monat, stand: f.snapshot }],
      });
      const r = await lade(db);
      expect(r.keyframes).toHaveLength(1);
      await speichereSpiel('auto', r.stand, db, null, { keyframes: r.keyframes ?? [] });
      const teile = await db.teile.toArray();
      expect(teile.map((t) => t.stand.meta.schemaVersion)).toEqual([SCHEMA_VERSION]);
      expect(kf((await lade(db)).keyframes)).toEqual(kf(r.keyframes));
    },
  );

  it('Rückweg: die alte App öffnet die neue Datenbank, der Spielstand lädt mit gültiger Prüfsumme', async () => {
    const name = `rueckweg-${nr++}`;
    const db = neueDb(name);
    const { stand, keyframes } = gespielt(13);
    await speichereSpiel('auto', stand, db, null, { keyframes });
    db.close();
    const alt = new AltDb(name);
    const e = await alt.spielstaende.get('auto');
    expect(e?.pruefsumme).toBe(spielstandHash(e?.snapshot as Spielstand));
    expect(spielstandHash(e?.snapshot as Spielstand)).toBe(spielstandHash(stand));
    // Die alte App speichert weiter (alles in der Zeile); danach liest die neue diesen Stand, nicht die alten Teile.
    const weiterer = weiter(stand, { typ: 'MONAT' }).stand;
    const eigene = [{ monat: weiterer.uhr.monat, stand: weiterer }];
    await alt.spielstaende.put(
      envelope('auto', weiterer, '2026-12-23T00:00:00.000Z', null, { keyframes: eigene }),
    );
    alt.close();
    const wieder = neueDb(name);
    const r = await lade(wieder);
    expect(spielstandHash(r.stand)).toBe(spielstandHash(weiterer));
    expect(kf(r.keyframes)).toEqual(kf(eigene));
  });

  it('Export aus der neuen Ablage ist Byte für Byte derselbe Inhalt wie vorher und lädt wieder', async () => {
    const db = neueDb();
    const { stand, keyframes } = gespielt(14);
    await speichereSpiel('auto', mitBefehl(stand), db, stand, { keyframes });
    const r = await lade(db);
    const direkt = baueEnvelope({ stand: mitBefehl(stand), monatsanfang: stand, keyframes, appVersion: 't' });
    const ausDb = baueEnvelope({
      stand: r.stand,
      monatsanfang: r.monatsanfang ?? null,
      keyframes: r.keyframes ?? [],
      appVersion: 't',
    });
    expect(ausDb.checksum).toBe(direkt.checksum);
    const wieder = await importiere(await exportiere(ausDb));
    expect(wieder.ok && wieder.e.checksum).toBe(direkt.checksum);
  });
});
