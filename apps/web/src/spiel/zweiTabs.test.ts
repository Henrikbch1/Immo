import 'fake-indexeddb/auto';
import { type Spielstand, spielstandHash } from '@immo/sim-core';
import { ImmoDb, ladeSpiel, listeSlots, speichereSpiel } from '@immo/storage';
import { afterEach, describe, expect, it } from 'vitest';
import { autosaveSpeicher } from './maschine.ts';
import { erzeugeSpielStore, type SpielStore } from './store.ts';

const SEED = '00112233445566778899aabbccddeeff';
const offen: ImmoDb[] = [];
let nr = 0;

/** Jeder Tab hat seine eigene Verbindung zur selben Datenbank. */
function tab(name: string): SpielStore {
  const db = new ImmoDb(name);
  offen.push(db);
  return erzeugeSpielStore(
    autosaveSpeicher(() => db),
    () => SEED,
  );
}
async function zweiTabs(monateInA: number) {
  const name = `zwei-tabs-${nr++}`;
  const a = tab(name);
  await a.initialisiere();
  a.starte('S1');
  await a.gespeichert();
  const b = tab(name);
  await b.initialisiere();
  for (let i = 0; i < monateInA; i++) a.weiter({ typ: 'MONAT' });
  await a.gespeichert();
  return { a, b, db: offen.at(-1) as ImmoDb };
}
const hash = (s: SpielStore) => spielstandHash(s.get().stand as Spielstand);
const imSlot = async (db: ImmoDb, slot: 'auto' | `manuell-${number}` = 'auto') => {
  const r = await ladeSpiel(slot, db);
  if (!r.ok) throw new Error(r.grund);
  return spielstandHash(r.stand);
};

afterEach(async () => {
  for (const db of offen.splice(0)) await db.delete();
});

describe('Zwei Tabs, ein Autosave-Slot (B-04)', () => {
  it('ein veralteter Tab überschreibt den neueren Stand nicht, sondern meldet den Konflikt', async () => {
    const { a, b, db } = await zweiTabs(4);
    b.weiter({ typ: 'MONAT' });
    await b.gespeichert();
    expect(await imSlot(db)).toBe(hash(a));
    expect(b.get()).toMatchObject({
      speicherstatus: 'konflikt',
      konflikt: { monat: a.get().stand?.uhr.monat },
    });
    // auch weitere Züge schreiben nicht
    b.weiter({ typ: 'MONAT' });
    await b.gespeichert();
    expect(await imSlot(db)).toBe(hash(a));
  });

  it('ohne eigene Änderung übernimmt der Tab den neueren Stand und spielt ohne Konflikt weiter', async () => {
    const { a, b, db } = await zweiTabs(4);
    await b.gleicheTabsAb();
    expect(hash(b)).toBe(hash(a));
    expect(b.get().uebernommen).toBe(a.get().stand?.uhr.monat);
    b.weiter({ typ: 'MONAT' });
    await b.gespeichert();
    expect(b.get()).toMatchObject({ speicherstatus: 'gespeichert', konflikt: null, uebernommen: null });
    expect(await imSlot(db)).toBe(hash(b));
    await a.gleicheTabsAb();
    expect(hash(a)).toBe(hash(b));
  });

  it('im anderen Tab gelöscht: Der Tab zeigt kein Spiel mehr und legt es nicht wieder an', async () => {
    const { a, b, db } = await zweiTabs(1);
    await b.gleicheTabsAb();
    expect(b.get().anderswoGeloescht).toBe(false);
    await a.loesche();
    await b.gleicheTabsAb();
    expect(b.get()).toMatchObject({ stand: null, anderswoGeloescht: true, speicherstatus: 'ruhe' });
    await b.gespeichert();
    expect((await ladeSpiel('auto', db)).ok).toBe(false);
    // Ein neues Spiel in diesem Tab geht ohne Konflikt.
    b.starte('S1');
    await b.gespeichert();
    expect(b.get()).toMatchObject({ speicherstatus: 'gespeichert', anderswoGeloescht: false });
  });

  it('zieht der Tab während des Abgleichs, gewinnt keiner still: Konflikt', async () => {
    const { a, b, db } = await zweiTabs(2);
    const abgleich = b.gleicheTabsAb();
    b.weiter({ typ: 'MONAT' });
    await abgleich;
    await b.gespeichert();
    expect(b.get().speicherstatus).toBe('konflikt');
    expect(await imSlot(db)).toBe(hash(a));
  });

  it('Wahl „anderer Stand“: der eigene liegt danach als Spielstand, der gespeicherte gilt', async () => {
    const { a, b, db } = await zweiTabs(4);
    b.weiter({ typ: 'MONAT' });
    const eigener = hash(b);
    await b.gespeichert();
    await b.loeseKonflikt('ANDERER', 'Aus dem zweiten Tab');
    expect(hash(b)).toBe(hash(a));
    expect(b.get().konflikt).toBeNull();
    expect(await imSlot(db, 'manuell-1')).toBe(eigener);
    b.weiter({ typ: 'MONAT' });
    await b.gespeichert();
    expect(b.get().speicherstatus).toBe('gespeichert');
  });

  it.each([
    ['sofort', 0],
    ['mitten im Laden', 2],
  ])(
    'ein Zug während der Wahl „anderer Stand“ (%s) überschreibt den gespeicherten Stand nicht',
    async (_wann, ms) => {
      const { a, b, db } = await zweiTabs(4);
      b.weiter({ typ: 'MONAT' });
      await b.gespeichert();
      const wahl = b.loeseKonflikt('ANDERER', 'Aus dem zweiten Tab');
      if (ms > 0) await new Promise((ok) => setTimeout(ok, ms));
      b.weiter({ typ: 'MONAT' });
      const eigener = hash(b);
      await wahl;
      await b.gespeichert();
      expect(await imSlot(db)).toBe(hash(a));
      expect(hash(b)).toBe(eigener);
      expect(b.get().speicherstatus).toBe('konflikt');
      await b.loeseKonflikt('ANDERER', 'Aus dem zweiten Tab');
      expect(hash(b)).toBe(hash(a));
      const slots = await listeSlots(db);
      const hashes = await Promise.all(
        slots.filter((s) => s.slot !== 'auto').map((s) => imSlot(db, s.slot as 'manuell-1')),
      );
      expect(hashes).toContain(eigener);
    },
  );

  it('Wahl „dieser Stand“: der fremde liegt danach unverändert als Spielstand', async () => {
    const { a, b, db } = await zweiTabs(4);
    b.weiter({ typ: 'MONAT' });
    await b.gespeichert();
    await b.loeseKonflikt('DIESER', 'Aus dem anderen Tab');
    expect(await imSlot(db)).toBe(hash(b));
    expect(await imSlot(db, 'manuell-1')).toBe(hash(a));
    expect((await listeSlots(db)).map((s) => s.name).sort()).toEqual(['Aus dem anderen Tab', 'Autosave']);
    expect(b.get()).toMatchObject({ konflikt: null, speicherstatus: 'gespeichert' });
  });

  it('auch ein Stand ohne Revision (ältere Version der App im anderen Tab) wird nicht überschrieben', async () => {
    const { a, b, db } = await zweiTabs(1);
    const e = await db.spielstaende.get('auto');
    if (!e) throw new Error('fehlt');
    const { revision: _r, ...ohne } = e;
    await db.spielstaende.put(ohne);
    b.weiter({ typ: 'MONAT' });
    await b.gespeichert();
    expect(b.get().speicherstatus).toBe('konflikt');
    expect(await imSlot(db)).toBe(hash(a));
  });

  it('ein neues Spiel im anderen Tab wird übernommen, auch nachdem dieser Tab ein altes gelöscht fand', async () => {
    const { a, b } = await zweiTabs(1);
    a.starte('S2');
    await a.gespeichert();
    await b.gleicheTabsAb();
    expect(b.get().stand?.meta.profilId).toBe('S2');
    // Bis 29.12.2026 blieb das gelöschte Spiel hier stehen, und der nächste Zug legte es wieder an (ZQ2 T10).
    await a.loesche();
    await b.gleicheTabsAb();
    expect(b.get().stand).toBeNull();
    a.starte('S3');
    await a.gespeichert();
    await b.gleicheTabsAb();
    expect(b.get()).toMatchObject({ anderswoGeloescht: false });
    expect(b.get().stand?.meta.profilId).toBe('S3');
  });

  it('zwei Tabs legen gleichzeitig einen Spielstand an: zwei Slots, keiner überschrieben', async () => {
    const { a, b, db } = await zweiTabs(1);
    const { speichereAls } = await import('./spielstaende.ts');
    const [x, y] = await Promise.all([
      speichereAls('A', a.get().stand as Spielstand, null, [], offen[0]),
      speichereAls('B', b.get().stand as Spielstand, null, [], db),
    ]);
    expect(x).not.toBe(y);
    expect(await listeSlots(db)).toHaveLength(3);
    await speichereSpiel('auto', a.get().stand as Spielstand, db);
  });
});
