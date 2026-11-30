import 'fake-indexeddb/auto';
import { monthIndex, neuesSpiel, spielstandHash } from '@immo/sim-core';
import { ImmoDb, ladeSpiel, loescheSpiel, speichereSpiel } from '@immo/storage';
import { afterEach, describe, expect, it } from 'vitest';
import { erzeugeSpielStore, neuerSeed, type Speicher } from './store.ts';

const SEED = '00112233445566778899aabbccddeeff';
let zaehler = 0;
const offen: ImmoDb[] = [];

function speicherMit(db: ImmoDb): Speicher {
  return {
    laden: () => ladeSpiel('auto', db),
    speichern: (s) => speichereSpiel('auto', s, db),
    loeschen: () => loescheSpiel('auto', db),
  };
}

function neueDb(): ImmoDb {
  const db = new ImmoDb(`immo-web-test-${zaehler++}`);
  offen.push(db);
  return db;
}

afterEach(async () => {
  for (const db of offen.splice(0)) await db.delete();
});

describe('Seed', () => {
  it('32 Hex-Zeichen, zufällig', () => {
    const a = neuerSeed();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(neuerSeed()).not.toBe(a);
  });
});

describe('Spiel-Store', () => {
  it('ohne gespeichertes Spiel: bereit, kein Stand', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()));
    expect(store.get().ladezustand).toBe('laedt');
    await store.initialisiere();
    expect(store.get()).toMatchObject({ ladezustand: 'bereit', stand: null });
  });

  it('starte: S1 im November 2026 mit 45.000 €, Autosave', async () => {
    const db = neueDb();
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    await store.initialisiere();
    const stand = store.starte('S1');
    expect(stand.uhr.monat).toBe(monthIndex(2026, 11));
    expect(stand.konten.giroCent).toBe(4_500_000);
    await store.gespeichert();
    expect(store.get().speicherstatus).toBe('gespeichert');
    const geladen = await ladeSpiel('auto', db);
    expect(geladen.ok && spielstandHash(geladen.stand)).toBe(spielstandHash(stand));
  });

  it('12× weiter: 54.000 € (Gehalt minus Lebenshaltung), gleich wie der Kern', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    store.starte('S1');
    for (let i = 0; i < 12; i++) store.weiter({ typ: 'MONAT' });
    const s = store.get().stand;
    expect(s?.konten.giroCent).toBe(5_400_000);
    expect(s?.uhr.monat).toBe(monthIndex(2027, 11));
    expect(s?.historie.every((h) => h.saldoCent === 310_000 - 235_000)).toBe(true);
    await store.gespeichert();
  });

  it('Neu laden: ein zweiter Store findet das Spiel wieder', async () => {
    const db = neueDb();
    const a = erzeugeSpielStore(speicherMit(db), () => SEED);
    a.starte('S2');
    a.weiter({ typ: 'BIS_DATUM', ziel: monthIndex(2027, 1) });
    await a.gespeichert();
    const b = erzeugeSpielStore(speicherMit(db));
    await b.initialisiere();
    expect(b.get().ladezustand).toBe('bereit');
    expect(spielstandHash(b.get().stand as never)).toBe(spielstandHash(a.get().stand as never));
  });

  it('beschädigter Slot: Ladefehler PRUEFSUMME statt stillem Neustart', async () => {
    const db = neueDb();
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    await speichereSpiel('auto', s, db);
    await db.spielstaende.update('auto', { pruefsumme: 'falsch' });
    const store = erzeugeSpielStore(speicherMit(db));
    await store.initialisiere();
    expect(store.get()).toMatchObject({ ladezustand: 'fehler', ladefehler: 'PRUEFSUMME', stand: null });
  });

  it('Speicherfehler bleibt sichtbar, erneuter Versuch räumt ihn auf', async () => {
    let kaputt = true;
    const store = erzeugeSpielStore(
      {
        laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
        speichern: async () => {
          if (kaputt) throw new Error('QuotaExceededError');
        },
        loeschen: async () => {},
      },
      () => SEED,
    );
    store.starte('S1');
    await store.gespeichert();
    expect(store.get()).toMatchObject({ speicherstatus: 'fehler', speicherfehler: 'QuotaExceededError' });
    kaputt = false;
    store.speichereErneut();
    await store.gespeichert();
    expect(store.get()).toMatchObject({ speicherstatus: 'gespeichert', speicherfehler: null });
  });

  it('weiter bis Jahresende: Meldung mit Zahl der Monate und Grund', () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    store.starte('S1');
    store.weiter({ typ: 'BIS_DATUM', ziel: monthIndex(2027, 1) });
    expect(store.get().meldung).toMatchObject({ simulierteMonate: 2, stoppGrund: 'ZIEL' });
  });

  it('offene Entscheidung hält an; fuehreAus entscheidet, danach geht es weiter', () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    store.starte('S6', {
      nettoMonatCent: 100_000,
      lebenshaltungMonatCent: 200_000,
      eigenkapitalCent: 50_000,
      regionId: 'R13',
      regionArs: '05315',
      regionName: 'Köln',
      haushalt: 'SINGLE',
    });
    store.weiter({ typ: 'MONAT' });
    const id = store.get().meldung?.entscheidungId;
    expect(id).toBe(`KONTO_NEGATIV-${monthIndex(2026, 11)}`);
    store.weiter({ typ: 'MONAT' });
    expect(store.get().meldung).toMatchObject({ simulierteMonate: 0, stoppGrund: 'ENTSCHEIDUNG' });
    expect(
      store.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: id as string, optionId: 'falsch' }),
    ).toMatchObject({
      code: 'OPTION_UNBEKANNT',
    });
    expect(
      store.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: id as string, optionId: 'verstanden' }),
    ).toBeNull();
    expect(store.weiter({ typ: 'MONAT' })?.simulierteMonate).toBe(1);
  });

  it('loesche: Slot leer, Stand weg', async () => {
    const db = neueDb();
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    store.starte('S3');
    await store.loesche();
    expect(store.get().stand).toBeNull();
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'KEIN_SPIEL' });
  });
});
