import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BEFEHL_ARGUMENTE } from '../befehle/argumente.ts';
import { katalogBefehl } from '../befehle/ereignisBefehl.ts';
import { bauteilVon } from '../gebaeude/bauteile.ts';
import type { Gebaeude } from '../gebaeude/typen.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { strom } from '../kern/zufall.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { offeneEntscheidungen } from '../speichern/spielstand.ts';
import { bremen, monate, SEED, startMitObjekt, tue } from '../testhelfer/bestand.ts';
import { baueWelt } from '../welt/typen.ts';
import { pruefeAusloeser } from './ausloeser.ts';
import { wertBedingung } from './bedingung.ts';
import { EREIGNIS_FELDPFADE } from './felder.ts';
import { instanzOrNull, optionVorschau } from './select.ts';
import type { Bedingung, EreignisInstanz, EreignisKatalogEintrag } from './typen.ts';

const HEIZUNG_DEFEKT: Bedingung = { op: 'gleich', feld: 'gebaeude.heizungAusgefallen', wert: true };

/** Testeintrag: Heizungsausfall (ZUSTAND) mit Standardfolge Notreparatur und einer Kette. */
function eintrag(id: string, aenderung: Partial<EreignisKatalogEintrag> = {}): EreignisKatalogEintrag {
  return {
    id,
    kategorie: 'GEBAEUDE',
    schema: 1,
    ausloeser: { typ: 'ZUSTAND', bedingung: HEIZUNG_DEFEKT, cooldownMonate: 0, einmalig: false },
    kontext: ['objekt'],
    stoppt: false,
    text: { titel: 'ev.test.titel', koerper: 'ev.test.text' },
    optionen: [
      {
        id: 'reparieren',
        kosten: { ap: 1 },
        befehl: { typ: 'bauteilNotreparatur', args: ['$objekt', 'HEIZUNG'] },
        folgenvorschau: { erwartung: ['Kosten für die Notreparatur'], spanne: true },
      },
      {
        id: 'warten',
        kosten: { ap: 0 },
        befehl: { typ: 'keine', args: [] },
        folgenvorschau: { erwartung: ['Die Miete bleibt gemindert'], spanne: false },
      },
    ],
    frist: { monate: 2, standardOption: 'reparieren' },
    status: 'DESIGN',
    quelle: 'Test',
    phase: 'P4',
    ...aenderung,
  };
}

const welt = (katalog: EreignisKatalogEintrag[]) => baueWelt([bremen()], { ereignisse: katalog });

/** Stand mit ausgefallener Heizung im Objekt O1. */
function mitAusfall(w: ReturnType<typeof welt>): Spielstand {
  const s = monate(startMitObjekt(w), w, 2);
  const g = s.gebaeude.O1 as Gebaeude;
  const defekt = {
    ...g,
    bauteile: g.bauteile.map((b) => (b.typ === 'HEIZUNG' ? { ...b, ausgefallenSeit: s.uhr.monat } : b)),
  };
  return { ...s, gebaeude: { ...s.gebaeude, O1: defekt } };
}

const instanzen = (s: Spielstand) => Object.values(s.ereignisse.instanzen);

describe('Bedingungen (02 §2.15)', () => {
  const feld = (pfad: string) => ({ 'a.x': 5, 'a.y': 'ja', 'a.z': true })[pfad];
  it('sechs Operatoren, fehlendes Feld ist falsch', () => {
    expect(wertBedingung({ op: 'mindestens', feld: 'a.x', wert: 5 }, feld)).toBe(true);
    expect(wertBedingung({ op: 'hoechstens', feld: 'a.x', wert: 4 }, feld)).toBe(false);
    expect(wertBedingung({ op: 'gleich', feld: 'a.y', wert: 'ja' }, feld)).toBe(true);
    expect(wertBedingung({ op: 'gleich', feld: 'a.fehlt', wert: 'ja' }, feld)).toBe(false);
    expect(wertBedingung({ op: 'nicht', teil: { op: 'gleich', feld: 'a.z', wert: false } }, feld)).toBe(true);
    expect(
      wertBedingung(
        {
          op: 'oder',
          teile: [
            { op: 'gleich', feld: 'a.y', wert: 'nein' },
            {
              op: 'und',
              teile: [
                { op: 'gleich', feld: 'a.z', wert: true },
                { op: 'mindestens', feld: 'a.x', wert: 1 },
              ],
            },
          ],
        },
        feld,
      ),
    ).toBe(true);
    expect(wertBedingung(undefined, feld)).toBe(true);
  });
  it('die Felder des Katalogs sind eine feste Liste', () => {
    expect(EREIGNIS_FELDPFADE.has('gebaeude.heizungAusgefallen')).toBe(true);
    expect(EREIGNIS_FELDPFADE.has('mv.kuendigungsreif')).toBe(true);
  });
});

describe('Ereignis-Engine A10 (02 §2.15)', () => {
  it('der Auslöser erzeugt Instanz, Chronik und Nachricht; Cooldown und maxOffen verhindern Wiederholung', () => {
    const w = welt([eintrag('E-90-test')]);
    let s = mitAusfall(w);
    s = monate(s, w, 1);
    const i = instanzen(s);
    expect(i).toHaveLength(1);
    expect(i[0]).toMatchObject({ katalogId: 'E-90-test', status: 'OFFEN' });
    expect(s.ereignisse.chronik.map((c) => c.art)).toEqual(['ERZEUGT']);
    const n = s.posteingang[i[0]?.nachrichtId as string] as Nachricht;
    expect(n).toMatchObject({ code: 'EREIGNIS', status: 'OFFEN', optionen: ['reparieren', 'warten'] });
    // Ein zweiter Monat erzeugt keine zweite offene Instanz (maxOffen 1 je Eintrag und Kontext).
    s = monate(s, w, 1);
    expect(instanzen(s).filter((x) => x.status === 'OFFEN').length).toBeLessThanOrEqual(1);
  });

  it('Fristablauf ergibt immer die Standardfolge, auch die Wirkung des Befehls (Property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 4 }),
        fc.constantFrom('reparieren', 'warten'),
        (frist, standard) => {
          const w = welt([eintrag('E-90-test', { frist: { monate: frist, standardOption: standard } })]);
          let s = mitAusfall(w);
          s = monate(s, w, 1);
          const id = instanzen(s)[0]?.id as string;
          for (let m = 0; m < frist + 2; m++) s = monate(s, w, 1);
          const i = instanzOrNull(s, id);
          expect(i?.status).toBe('STANDARD');
          expect(i?.gewaehlt).toBe(standard);
          expect(s.posteingang[i?.nachrichtId as string]?.status).toBe('ENTSCHIEDEN');
          const repariert = bauteilVon(s.gebaeude.O1 as Gebaeude, 'HEIZUNG').ausgefallenSeit === undefined;
          expect(repariert).toBe(standard === 'reparieren');
          expect(s.ereignisse.chronik.some((c) => c.art === 'STANDARD' && c.instanzId === id)).toBe(true);
        },
      ),
      { numRuns: 12 },
    );
  });

  it('eine Instanz ohne Katalogeintrag (umbenannt) verfällt und blockiert keine neuen Ereignisse', () => {
    const alt = welt([eintrag('E-90-test')]);
    let s = monate(mitAusfall(alt), alt, 1);
    const i = instanzen(s)[0] as EreignisInstanz;
    expect(i.status).toBe('OFFEN');
    const neu = welt([eintrag('E-91-test')]);
    s = monate(s, neu, 1);
    expect(instanzOrNull(s, i.id)?.status).toBe('VERFALLEN');
    expect(s.posteingang[i.nachrichtId]?.status).toBe('VERFALLEN');
    expect(instanzen(s).some((x) => x.katalogId === 'E-91-test' && x.status === 'OFFEN')).toBe(true);
  });

  it('eine Entscheidung im Posteingang schließt die Instanz und führt den Katalogbefehl aus', () => {
    const w = welt([eintrag('E-90-test')]);
    let s = monate(mitAusfall(w), w, 1);
    const i = instanzen(s)[0];
    const vorher = s.konten.giroCent;
    s = tue(s, w, {
      typ: 'ereignisEntscheiden',
      nachrichtId: i?.nachrichtId as string,
      optionId: 'reparieren',
    });
    expect(bauteilVon(s.gebaeude.O1 as Gebaeude, 'HEIZUNG').ausgefallenSeit).toBeUndefined();
    expect(s.konten.giroCent).toBeLessThan(vorher);
    s = monate(s, w, 1);
    expect(instanzOrNull(s, i?.id as string)).toMatchObject({
      status: 'ENTSCHIEDEN',
      gewaehlt: 'reparieren',
    });
  });

  it('Kette: die Option löst das Folgeereignis aus', () => {
    const erst = eintrag('E-90-test', {
      optionen: [
        {
          ...eintrag('x').optionen[1],
          id: 'weiter',
          kette: 'E-91-folge',
        } as EreignisKatalogEintrag['optionen'][number],
      ],
      frist: { monate: 3, standardOption: 'weiter' },
    });
    const folge = eintrag('E-91-folge', { ausloeser: { typ: 'KETTE', nach: 'E-90-test' } });
    const w = welt([erst, folge]);
    let s = monate(mitAusfall(w), w, 1);
    s = tue(s, w, {
      typ: 'ereignisEntscheiden',
      nachrichtId: instanzen(s)[0]?.nachrichtId as string,
      optionId: 'weiter',
    });
    s = monate(s, w, 1);
    expect(instanzen(s).map((i) => i.katalogId)).toContain('E-91-folge');
  });

  it('offene Ereignisse mit stoppt oder Frist von höchstens einem Monat halten „Weiter“ an', () => {
    const w = welt([eintrag('E-90-test', { stoppt: false, frist: { monate: 1, standardOption: 'warten' } })]);
    const s = monate(mitAusfall(w), w, 1);
    expect(offeneEntscheidungen(s).filter((n) => n.code === 'EREIGNIS').length).toBe(1);
    const w2 = welt([
      eintrag('E-90-test', { stoppt: false, frist: { monate: 4, standardOption: 'warten' } }),
    ]);
    expect(
      offeneEntscheidungen(monate(mitAusfall(w2), w2, 1)).filter((n) => n.code === 'EREIGNIS').length,
    ).toBe(0);
  });

  it('Determinismus: gleicher Stand und Katalog, gleiche Instanzen; die Reihenfolge der Eingabe ist egal', () => {
    const a = eintrag('E-90-test');
    const b = eintrag('E-91-zweit', { optionen: a.optionen });
    const w1 = welt([a, b]);
    const w2 = welt([b, a]);
    expect(w1.hash).toBe(w2.hash);
    const s1 = monate(mitAusfall(w1), w1, 3);
    const s2 = monate(mitAusfall(w2), w2, 3);
    expect(pruefsumme(s1)).toBe(pruefsumme(s2));
    expect(pruefsumme(s1.ereignisse)).toBe(pruefsumme(monate(mitAusfall(w1), w1, 3).ereignisse));
  });

  it('die Vorschau einer Option verbraucht keinen Zufall und ändert den Zustand nicht (INV-08)', () => {
    const e = eintrag('E-90-test');
    const w = welt([e]);
    const s = monate(mitAusfall(w), w, 1);
    const hash = pruefsumme(s);
    const rngVorher = strom(SEED, 'EVENTS', 1, 'x').zahl(0);
    const v = optionVorschau(e, 'reparieren');
    expect(v?.erwartung).toEqual(['Kosten für die Notreparatur']);
    expect(pruefsumme(s)).toBe(hash);
    expect(strom(SEED, 'EVENTS', 1, 'x').zahl(0)).toBe(rngVorher);
    expect(optionVorschau(e, 'gibtEsNicht')).toBeNull();
  });

  it('Dichte skaliert nur die Raten, nie die Optionen (Property)', () => {
    const hazard = eintrag('E-92-hazard', {
      ausloeser: {
        typ: 'HAZARD',
        rate: { param: 'building.hazard.max', spanne: { von: 100, bis: 2000 } },
        cooldownMonate: 0,
      },
    });
    const w = welt([hazard]);
    const s = startMitObjekt(w);
    const wirf = (id: string, k: string) => strom(SEED, 'EVENTS', 7, id, k);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20_000 }), fc.integer({ min: 0, max: 20_000 }), (d1, d2) => {
        const [klein, gross] = d1 <= d2 ? [d1, d2] : [d2, d1];
        const k1 = pruefeAusloeser(s, [hazard], s.uhr.monat, wirf, klein, () => true);
        const k2 = pruefeAusloeser(s, [hazard], s.uhr.monat, wirf, gross, () => true);
        // Gleicher Wurf, höhere Dichte: jeder Treffer bleibt ein Treffer; Optionen sind dieselben Katalogdaten.
        expect(k1.length).toBeLessThanOrEqual(k2.length);
        for (const t of k1) expect(t.eintrag.optionen).toEqual(hazard.optionen);
      }),
    );
  });

  it('jede Option jedes Katalogeintrags ergibt einen gültigen Befehl (oder keine Wirkung)', () => {
    const e = eintrag('E-90-test');
    const w = welt([e]);
    const n: Nachricht = {
      id: 'N',
      code: 'EREIGNIS',
      monat: 0 as never,
      params: { katalogId: e.id, objektId: 'O1' },
      gelesen: false,
      stoppt: false,
      status: 'OFFEN',
    };
    for (const o of e.optionen) {
      const b = katalogBefehl(w, n, o.id, { id: 'x', monat: 0 as never });
      if (o.befehl.typ === 'keine') expect(b).toBeNull();
      else {
        expect(b).toMatchObject({ typ: o.befehl.typ, objektId: 'O1', bauteil: 'HEIZUNG' });
        expect(Object.hasOwn(BEFEHL_ARGUMENTE, o.befehl.typ)).toBe(true);
      }
    }
  });
});
