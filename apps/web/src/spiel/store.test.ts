import 'fake-indexeddb/auto';
import {
  aktiveAngebotIds,
  checkpointsVon,
  monthIndex,
  neuesSpiel,
  type Spielstand,
  spielstandHash,
  weiter as weiterImKern,
} from '@immo/sim-core';
import { ImmoDb, ladeSpiel, loescheSpiel, speichereSpiel } from '@immo/storage';
import { afterEach, describe, expect, it } from 'vitest';
import { erzeugeSpielStore, neuerSeed, type Speicher } from './store.ts';

const SEED = '00112233445566778899aabbccddeeff';
let zaehler = 0;
const offen: ImmoDb[] = [];

function speicherMit(db: ImmoDb): Speicher {
  return {
    laden: () => ladeSpiel('auto', db),
    speichern: (s, anfang, keyframes, rueckblicke) =>
      speichereSpiel('auto', s, db, anfang, { keyframes, rueckblicke }),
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

describe('Autosave fasst zusammen (P-01)', () => {
  it('wartet schon ein neuerer Stand, wird nur dieser geschrieben; der letzte Stand landet immer im Slot', async () => {
    const db = neueDb();
    const geschrieben: number[] = [];
    const basis = speicherMit(db);
    const store = erzeugeSpielStore(
      {
        ...basis,
        speichern: async (s, ...rest) => {
          geschrieben.push(s.uhr.monat);
          return basis.speichern(s, ...rest);
        },
      },
      () => SEED,
    );
    await store.initialisiere();
    const start = (store.starte('S1') as Spielstand).uhr.monat;
    await store.gespeichert();
    for (let i = 0; i < 5; i++) store.weiter({ typ: 'MONAT' });
    await store.gespeichert();
    expect(geschrieben).toEqual([start, start + 5]);
    expect(store.get().speicherstatus).toBe('gespeichert');
    const r = await ladeSpiel('auto', db);
    expect(r.ok && spielstandHash(r.stand)).toBe(spielstandHash(store.get().stand as Spielstand));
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
    const stand = store.starte('S1') as Spielstand;
    expect(stand.uhr.monat).toBe(monthIndex(2026, 11));
    expect(stand.konten.giroCent).toBe(4_500_000);
    await store.gespeichert();
    expect(store.get().speicherstatus).toBe('gespeichert');
    const geladen = await ladeSpiel('auto', db);
    expect(geladen.ok && spielstandHash(geladen.stand)).toBe(spielstandHash(stand));
  });

  it('12× weiter: 54.000 € (Gehalt minus Lebenshaltung), gleich wie der Kern', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    await store.initialisiere();
    store.starte('S1');
    for (let i = 0; i < 12; i++) store.weiter({ typ: 'MONAT' });
    const s = store.get().stand;
    expect(s?.konten.giroCent).toBe(5_400_000);
    expect(s?.uhr.monat).toBe(monthIndex(2027, 11));
    expect(s?.historie.every((h) => h.saldoCent === 310_000 - 235_000)).toBe(true);
    await store.gespeichert();
  });

  it('Keyframes: Start und jährlich, sie überstehen das Neuladen', async () => {
    const db = neueDb();
    const a = erzeugeSpielStore(speicherMit(db), () => SEED);
    await a.initialisiere();
    a.starte('S1');
    expect(a.get().keyframes.map((k) => k.monat)).toEqual([monthIndex(2026, 11)]);
    for (let i = 0; i < 13; i++) a.weiter({ typ: 'MONAT' });
    expect(a.get().keyframes.map((k) => k.monat)).toEqual([monthIndex(2026, 11), monthIndex(2027, 11)]);
    await a.gespeichert();
    const b = erzeugeSpielStore(speicherMit(db));
    await b.initialisiere();
    expect(b.get().keyframes.map((k) => k.monat)).toEqual([monthIndex(2026, 11), monthIndex(2027, 11)]);
  });

  it('Keyframes: auch „bis Datum“ über mehrere Jahre legt jeden Jahres-Keyframe an', async () => {
    const a = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    await a.initialisiere();
    a.starte('S1');
    a.weiter({ typ: 'BIS_DATUM', ziel: monthIndex(2029, 2) });
    expect(a.get().keyframes.map((k) => k.monat)).toEqual([
      monthIndex(2026, 11),
      monthIndex(2027, 11),
      monthIndex(2028, 11),
    ]);
    await a.gespeichert();
  });

  it('R-10: Speichern nach weiter spiegelt Monat t+1, ohne Laufzeit-Flag', async () => {
    const db = neueDb();
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    await store.initialisiere();
    const start = store.starte('S1') as Spielstand;
    store.weiter({ typ: 'MONAT' });
    await store.gespeichert();
    const e = await db.spielstaende.get('auto');
    if (!e) throw new Error('kein Slot');
    expect(e.gespeichertMonat).toBe(start.uhr.monat + 1);
    expect((e.snapshot as Spielstand).uhr.monat).toBe(start.uhr.monat + 1);
    expect(JSON.stringify(e.snapshot)).not.toMatch(/running|laeuft|"weiter/);
  });

  it('Neu laden: ein zweiter Store findet das Spiel wieder', async () => {
    const db = neueDb();
    const a = erzeugeSpielStore(speicherMit(db), () => SEED);
    await a.initialisiere();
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
    await store.initialisiere();
    store.starte('S1');
    await store.gespeichert();
    expect(store.get()).toMatchObject({ speicherstatus: 'fehler', speicherfehler: 'QuotaExceededError' });
    kaputt = false;
    store.speichereErneut();
    await store.gespeichert();
    expect(store.get()).toMatchObject({ speicherstatus: 'gespeichert', speicherfehler: null });
  });

  it('weiter bis Jahresende: Meldung mit Zahl der Monate und Grund', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    await store.initialisiere();
    store.starte('S1');
    store.weiter({ typ: 'BIS_DATUM', ziel: monthIndex(2027, 1) });
    expect(store.get().meldung).toMatchObject({ simulierteMonate: 2, stoppGrund: 'ZIEL' });
  });

  it('offene Entscheidung hält an; fuehreAus entscheidet, danach geht es weiter', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    await store.initialisiere();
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
    await store.initialisiere();
    store.starte('S3');
    await store.loesche();
    expect(store.get().stand).toBeNull();
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'KEIN_SPIEL' });
  });

  it('starte während des Ladens wird abgelehnt; der gespeicherte Stand bleibt erhalten', async () => {
    const db = neueDb();
    const gespeichert = weiterImKern(neuesSpiel({ profilId: 'S2', seed: SEED }), { typ: 'MONAT' }).stand;
    await speichereSpiel('auto', gespeichert, db);
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    const laden = store.initialisiere();
    expect(store.get().ladezustand).toBe('laedt');
    expect(store.starte('S1')).toBeNull();
    await laden;
    await store.gespeichert();
    expect(spielstandHash(store.get().stand as Spielstand)).toBe(spielstandHash(gespeichert));
    const imSlot = await ladeSpiel('auto', db);
    expect(imSlot.ok && spielstandHash(imSlot.stand)).toBe(spielstandHash(gespeichert));
  });

  it('loesche: ein Weiter während des Löschens schreibt den Slot nicht wieder', async () => {
    const db = neueDb();
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    await store.initialisiere();
    store.starte('S3');
    const loeschen = store.loesche();
    expect(store.get().stand).toBeNull();
    store.weiter({ typ: 'MONAT' });
    store.fuehreAus({ typ: 'lebenshaltungAnpassen', neuCent: 100_000 });
    expect(await loeschen).toBe(true);
    await store.gespeichert();
    expect(store.get().stand).toBeNull();
    expect(await ladeSpiel('auto', db)).toEqual({ ok: false, grund: 'KEIN_SPIEL' });
  });

  it('loesche: Autosaves vor dem Löschen landen nicht nach dem Löschen im Slot', async () => {
    const reihenfolge: string[] = [];
    const store = erzeugeSpielStore(
      {
        laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
        speichern: async (s) => {
          await Promise.resolve();
          reihenfolge.push(`put ${s.uhr.monat}`);
        },
        loeschen: async () => {
          reihenfolge.push('delete');
        },
      },
      () => SEED,
    );
    await store.initialisiere();
    store.starte('S1');
    store.weiter({ typ: 'MONAT' });
    await store.loesche();
    await store.gespeichert();
    expect(reihenfolge.at(-1)).toBe('delete');
  });

  it('Löschfehler bleibt sichtbar; ein neues Spiel im Speicher geht trotzdem', async () => {
    let kaputt = true;
    const store = erzeugeSpielStore(
      {
        laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
        speichern: async () => {},
        loeschen: async () => {
          if (kaputt) throw new Error('UnknownError');
        },
      },
      () => SEED,
    );
    await store.initialisiere();
    store.starte('S1');
    expect(await store.loesche()).toBe(false);
    expect(store.get()).toMatchObject({ stand: null, ladezustand: 'bereit', loeschfehler: 'UnknownError' });
    expect(store.starte('S2')?.meta.profilId).toBe('S2');
    await store.gespeichert();
    // Das neue Spiel überschreibt den alten Slot: der Löschfehler ist damit erledigt.
    expect(store.get()).toMatchObject({ speicherstatus: 'gespeichert', loeschfehler: null });
    kaputt = false;
    expect(await store.loesche()).toBe(true);
    expect(store.get().loeschfehler).toBeNull();
  });

  it('initialisiere: ein Lesefehler überschreibt kein schon geladenes Spiel', async () => {
    const s = neuesSpiel({ profilId: 'S1', seed: SEED });
    let aufruf = 0;
    const store = erzeugeSpielStore({
      laden: async () => {
        aufruf += 1;
        if (aufruf === 1) return { ok: true, stand: s };
        throw new Error('gesperrt');
      },
      speichern: async () => {},
      loeschen: async () => {},
    });
    await Promise.all([store.initialisiere(), store.initialisiere()]);
    expect(store.get()).toMatchObject({ ladezustand: 'bereit', ladefehler: null, stand: s });
  });
});

describe('Undo im Monat (Z7 T6)', () => {
  async function bereit(db = neueDb()) {
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    await store.initialisiere();
    store.starte('S1');
    return { store, db };
  }

  it('nach dem Start ist nichts zurückzunehmen; nach einem Befehl wieder der Stand davor; nach „Weiter“ nichts mehr', async () => {
    const { store } = await bereit();
    expect(store.rueckgaengig()).toBe(false);
    const s0 = store.get().stand as Spielstand;
    expect(store.fuehreAus({ typ: 'hilfestufeSetzen', stufe: 1 })).toBeNull();
    expect(store.rueckgaengig()).toBe(true);
    expect(spielstandHash(store.get().stand as Spielstand)).toBe(spielstandHash(s0));
    expect(store.rueckgaengig()).toBe(false);
    store.fuehreAus({ typ: 'hilfestufeSetzen', stufe: 3 });
    store.weiter({ typ: 'MONAT' });
    expect(store.rueckgaengig()).toBe(false);
    expect(store.get().monatsanfang).toBe(store.get().stand);
  });

  it('Folgenvorschau ändert den Zustand nicht', async () => {
    const { store } = await bereit();
    const vorher = store.get().stand as Spielstand;
    const v = store.vorschau({ typ: 'hilfestufeSetzen', stufe: 3 });
    expect(v?.ok).toBe(true);
    expect(store.get().stand).toBe(vorher);
  });

  it('der Monatsanfang überlebt Speichern und Laden: Undo geht auch nach einem Neustart', async () => {
    const { store, db } = await bereit();
    const s0 = store.get().stand as Spielstand;
    store.fuehreAus({ typ: 'hilfestufeSetzen', stufe: 1 });
    await store.gespeichert();
    const neu = erzeugeSpielStore(speicherMit(db), () => SEED);
    await neu.initialisiere();
    expect(neu.rueckgaengig()).toBe(true);
    expect(spielstandHash(neu.get().stand as Spielstand)).toBe(spielstandHash(s0));
  });

  it('ohne gespeicherten Monatsanfang gibt es Undo erst im nächsten Monat, nach einem Befehl im selben Monat nicht', async () => {
    const db = neueDb();
    const s0 = neuesSpiel({ profilId: 'S1', seed: SEED });
    await speichereSpiel('auto', s0, db);
    const a = erzeugeSpielStore(speicherMit(db), () => SEED);
    await a.initialisiere();
    expect(a.get().monatsanfang).toBe(a.get().stand);
    a.fuehreAus({ typ: 'hilfestufeSetzen', stufe: 1 });
    await a.gespeichert();
    // Gleicher Slot, aber ohne Monatsanfang geschrieben (wie vor Z7).
    await speichereSpiel('auto', a.get().stand as Spielstand, db);
    const b = erzeugeSpielStore(speicherMit(db), () => SEED);
    await b.initialisiere();
    expect(b.get().monatsanfang).toBeNull();
    expect(b.rueckgaengig()).toBe(false);
  });
});

describe('Checkpoints im Lernmodus (Z18)', () => {
  it('vor einer Besichtigung entsteht ein Checkpoint, Zurück ergibt denselben Hash und einen Rückblick', async () => {
    const db = neueDb();
    const store = erzeugeSpielStore(speicherMit(db), () => SEED);
    await store.initialisiere();
    const start = store.starte('S1', undefined, { hilfestufe: 1 }) as Spielstand;
    const hash0 = spielstandHash(start);
    const angebotId = aktiveAngebotIds(start, start.spieler.regionId)[0] as string;
    expect(store.fuehreAus({ typ: 'besichtigungBuchen', angebotId })).toBeNull();
    const cps = checkpointsVon(store.get().keyframes);
    expect(cps).toHaveLength(1);
    expect(cps[0]?.anlass).toMatchObject({ art: 'ENTSCHEIDUNG', befehlTyp: 'besichtigungBuchen', angebotId });
    store.weiter({ typ: 'MONAT' });
    expect(store.zurueckZuCheckpoint(0)).toBe(true);
    const z = store.get();
    expect(spielstandHash(z.stand as Spielstand)).toBe(hash0);
    expect(checkpointsVon(z.keyframes)).toHaveLength(0);
    expect(z.rueckblicke).toHaveLength(1);
    expect(z.rueckblicke[0]).toMatchObject({
      verworfenBisMonat: start.uhr.monat + 1,
      befehle: { besichtigungBuchen: 1 },
    });
    // Rückblick und Checkpoints überstehen Speichern und Laden
    await store.gespeichert();
    const geladen = await ladeSpiel('auto', db);
    if (!geladen.ok) throw new Error(geladen.grund);
    expect(geladen.rueckblicke).toHaveLength(1);
    expect(store.zurueckZuCheckpoint(0)).toBe(false);
  });

  it('ohne Lernmodus gibt es keine Checkpoints und kein Zurück', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    await store.initialisiere();
    const start = store.starte('S1') as Spielstand;
    const angebotId = aktiveAngebotIds(start, start.spieler.regionId)[0] as string;
    store.fuehreAus({ typ: 'besichtigungBuchen', angebotId });
    expect(checkpointsVon(store.get().keyframes)).toHaveLength(0);
    expect(store.zurueckZuCheckpoint(0)).toBe(false);
  });

  it('zu Jahresbeginn legt „Weiter“ im Lernmodus einen Checkpoint an', async () => {
    const store = erzeugeSpielStore(speicherMit(neueDb()), () => SEED);
    await store.initialisiere();
    store.starte('S1', undefined, { hilfestufe: 1 });
    store.weiter({ typ: 'MONAT' });
    store.weiter({ typ: 'MONAT' });
    const cps = checkpointsVon(store.get().keyframes);
    expect(cps.map((c) => c.anlass?.art)).toEqual(['JAHRESBEGINN']);
  });
});
