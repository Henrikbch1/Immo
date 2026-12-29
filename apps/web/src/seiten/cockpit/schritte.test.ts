import {
  aktiveAngebotIds,
  anwenden,
  type BefehlDaten,
  befehl,
  monatsSchritt,
  neuesSpiel,
  plusMonate,
  type Spielstand,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import {
  MPB_GILT,
  reichesSpiel,
  startMitObjekt,
  weltMit,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { naechsteSchritte } from './schritte.ts';

const welt = weltMit(MPB_GILT);
const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), welt);
/** Offene Nachrichten gelesen: sonst steht immer die Nachricht vorn. */
const gelesen = (s: Spielstand): Spielstand => ({
  ...s,
  posteingang: Object.fromEntries(
    Object.entries(s.posteingang).map(([id, n]) => [id, { ...n, status: 'INFO' as const, stoppt: false }]),
  ),
});
const jetzt = (s: Spielstand) => naechsteSchritte(s).jetzt;

describe('Nächster Schritt (U-01)', () => {
  it('neues Spiel: Markt, danach die Frage an die Bank', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt });
    expect(naechsteSchritte(s)).toMatchObject({ jetzt: { id: 'markt' }, danach: [{ id: 'bank' }] });
  });

  it('erinnert einen Monat vor dem Ablauf an die Finanzierungsbestätigung (Z24)', () => {
    let s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt });
    s = tue(s, { typ: 'bestaetigungAnfragen', bankId: 'B1', ekEinsatzCent: s.konten.giroCent });
    const bis = s.bank.bestaetigungen?.B1?.gueltigBis as number;
    expect(naechsteSchritte(s, welt)).toMatchObject({ jetzt: { id: 'markt' }, danach: [] });
    const spaeter = { ...s, uhr: { ...s.uhr, monat: plusMonate(s.uhr.monat, bis - 1 - s.uhr.monat) } };
    expect(naechsteSchritte(spaeter, welt).jetzt).toMatchObject({
      id: 'bestaetigung',
      ziel: { typ: 'bank' },
    });
    const danach = { ...s, uhr: { ...s.uhr, monat: plusMonate(s.uhr.monat, bis + 1 - s.uhr.monat) } };
    expect(naechsteSchritte(danach, welt).danach).toMatchObject([{ id: 'bank' }]);
  });

  it('folgt dem Kauf vom Gebot über den Notar bis zur Übergabe', () => {
    let s = reichesSpiel(welt);
    const angebotId = aktiveAngebotIds(s, 'R01')[0] as string;
    s = tue(s, { typ: 'dealStarten', angebotId });
    expect(jetzt(s)).toMatchObject({ id: 'kauf-D1', titel: 'Entscheide, ob du ein Gebot abgibst' });
    s = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: s.angebote[angebotId]?.preisCent as number });
    expect(jetzt(gelesen(s)).id).toBe('warten');
    for (let i = 0; i < 10 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, welt);
    expect(jetzt(gelesen(s)).titel).toBe('Beurkunde den Kauf beim Notar');
    // Ohne das Geld ist die Beurkundung nicht der nächste Schritt, sondern die Finanzierung.
    const arm = gelesen({ ...s, konten: { ...s.konten, giroCent: 1_000_00 } });
    expect(jetzt(arm).titel).toBe('Kläre die Finanzierung');
    s = tue(s, { typ: 'beurkunden', dealId: 'D1' });
    expect(jetzt(gelesen(s))).toMatchObject({ id: 'warten', ziel: { typ: 'kauf', dealId: 'D1' } });
  });

  it('offener Besichtigungstermin (ZR): nur solange er offen und das Angebot aktiv ist', () => {
    const s = gelesen(reichesSpiel(welt));
    const id = aktiveAngebotIds(s, 'R01')[0] as string;
    const mit = (r: object): Spielstand => ({
      ...s,
      wissen: {
        ...s.wissen,
        [id]: { ...s.wissen[id], rundgang: { gesehen: {}, angestrichen: [], ...r } } as never,
      },
    });
    expect(jetzt(mit({ offenSeit: s.uhr.monat, selbst: true }))).toMatchObject({
      titel: 'Geh zu deinem Besichtigungstermin',
      ziel: { typ: 'besichtigung', angebotId: id },
    });
    expect(jetzt(mit({ selbst: true })).id).not.toBe(`besichtigung-${id}`);
  });

  it('mit Bestand und ohne offene Punkte: Portfolio statt Markt', () => {
    expect(jetzt(gelesen(startMitObjekt(welt))).ziel).toEqual({ typ: 'portfolio' });
  });

  it('leere Einheit, Zinsbindung und offene Nachricht: Dringendes zuerst, höchstens zwei weitere', () => {
    const basis = standMitDarlehen(welt, 24);
    const e1 = basis.einheiten.E1;
    if (!e1) throw new Error('keine Einheit');
    const leer = gelesen({
      ...basis,
      einheiten: { ...basis.einheiten, E1: { ...e1, status: 'LEER_HERRICHTUNG' } },
      darlehen: {
        L1: {
          ...(basis.darlehen.L1 as never as object),
          bindungEnde: plusMonate(basis.uhr.monat, 8),
        } as never,
      },
    });
    const a = naechsteSchritte(leer);
    expect(a.jetzt).toMatchObject({
      id: 'leer',
      ziel: { typ: 'vermieten', objektId: 'O1', einheitId: 'E1' },
    });
    expect(a.danach.map((x) => x.id)).toEqual(['anschluss-L1']);

    const mitPost = {
      ...leer,
      posteingang: {
        ...leer.posteingang,
        X: {
          id: 'X',
          code: 'KONTO_NEGATIV' as const,
          monat: leer.uhr.monat,
          params: { monat: leer.uhr.monat, saldoCent: -1 },
          gelesen: false,
          stoppt: true,
          optionen: ['verstanden'],
          status: 'OFFEN' as const,
        },
      },
    } as Spielstand;
    const b = naechsteSchritte(mitPost);
    expect(b.jetzt.ziel).toEqual({ typ: 'nachricht', id: 'X' });
    expect(b.danach.map((x) => x.id)).toEqual(['leer', 'anschluss-L1']);
  });

  it('Krise ab Stufe 2 geht vor dem Kauf', () => {
    const s = gelesen(startMitObjekt(welt));
    const krise = { ...(s.krise ?? {}), stufe: 'ROT', stufeSeit: s.uhr.monat } as never;
    expect(jetzt({ ...s, krise }).ziel).toEqual({ typ: 'krise' });
  });

  it('keine Gedankenstriche und keine Mittelpunkte in den Texten', () => {
    for (const s of [reichesSpiel(welt), startMitObjekt(welt), standMitDarlehen(welt, 24)]) {
      const a = naechsteSchritte(s);
      expect(JSON.stringify(a)).not.toMatch(/[–—]| · |Sprint/);
    }
  });
});
