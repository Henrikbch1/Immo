/**
 * Spielstand für E2E: Objekt O1 im Bestand (Kauf ohne Darlehen) mit leerer Einheit E1, in der echten Welt der App.
 * Wird als Speicherstand in IndexedDB gelegt, so entfällt der lange Kaufweg; der Kaufweg selbst prüft `kauf.spec.ts`.
 */
import {
  aktiveAngebotIds,
  anwenden,
  type BefehlDaten,
  befehl,
  bucheSofort,
  monatsSchritt,
  neuesSpiel,
  pruefsumme,
  type Spielstand,
} from '@immo/sim-core';
import { weltDerApp } from '../src/spiel/welt.ts';

const SEED = '5eed0000000000000000000000000c03';

export function standMitLeererEinheit(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), welt);
  let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
    art: 'START',
    betragCent: 2_000_000_00,
  });
  const region = Object.keys(s.regionen)[0] as string;
  const angebotId = aktiveAngebotIds(s, region)[0] as string;
  const preis = s.angebote[angebotId]?.preisCent as number;
  s = tue(s, { typ: 'dealStarten', angebotId });
  s = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: preis });
  for (let i = 0; i < 10 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, welt);
  s = tue(s, { typ: 'beurkunden', dealId: 'D1' });
  for (let i = 0; i < 10 && !s.objekte.O1; i++) s = monatsSchritt(s, welt);
  if (!s.objekte.O1) throw new Error('E2E-Stand: Objekt wurde nicht übergeben');
  const e = s.einheiten.E1;
  if (!e) throw new Error('E2E-Stand: keine Einheit E1');
  const { mvId, ...ohneMv } = e;
  const { [mvId as string]: _v, ...mvRest } = s.mietvertraege;
  const { [mvId as string]: _t, ...treuRest } = s.konten.treuhand;
  void _v;
  void _t;
  // Offene Nachrichten aus dem Kauf (etwa die Antwort des Verkäufers) würden „Weiter“ anhalten.
  const post = Object.fromEntries(
    Object.entries(s.posteingang).map(([id, n]) => [
      id,
      n.status === 'OFFEN' ? { ...n, status: 'VERFALLEN' as const, stoppt: false } : n,
    ]),
  );
  const stand: Spielstand = {
    ...s,
    posteingang: post,
    einheiten: { ...s.einheiten, E1: { ...ohneMv, status: 'LEER_HERRICHTUNG' } },
    mietvertraege: mvRest,
    konten: { ...s.konten, treuhand: treuRest },
  };
  return {
    stand,
    envelope: {
      slot: 'auto',
      schemaVersion: stand.meta.schemaVersion,
      rulesVersion: stand.meta.rulesVersion,
      seed: stand.meta.seed,
      gespeichertMonat: stand.uhr.monat,
      gespeichertAm: '2026-12-05T10:00:00.000Z',
      snapshot: stand,
      pruefsumme: pruefsumme(stand),
    },
  };
}

/**
 * Spielstand mit vermieteter Einheit E1 (Bestandsmieter), ein Jahr nach dem Kauf: Sperrfristen der Mieterhöhung sind
 * erfüllt. Die Miete wird niedrig gesetzt, damit Spielraum bis zur Vergleichsmiete bleibt; der Mieter zahlt zuverlässig.
 */
export function standMitMieter(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const basis = (() => {
    // Wie `standMitLeererEinheit` bis zur Übergabe, aber der Bestandsmieter bleibt.
    let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
      art: 'START',
      betragCent: 2_000_000_00,
    });
    const region = Object.keys(s.regionen)[0] as string;
    const angebotId = aktiveAngebotIds(s, region)[0] as string;
    const preis = s.angebote[angebotId]?.preisCent as number;
    const tue = (x: Spielstand, d: BefehlDaten) => anwenden(x, befehl(x, d), welt);
    s = tue(s, { typ: 'dealStarten', angebotId });
    s = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: preis });
    for (let i = 0; i < 10 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, welt);
    s = tue(s, { typ: 'beurkunden', dealId: 'D1' });
    for (let i = 0; i < 10 && !s.objekte.O1; i++) s = monatsSchritt(s, welt);
    return s;
  })();
  const mv = basis.mietvertraege.MV1;
  const m = mv ? basis.mieter[mv.mieterId] : undefined;
  if (!mv || !m) throw new Error('E2E-Stand: kein Bestandsmieter');
  let s: Spielstand = {
    ...basis,
    mieter: {
      ...basis.mieter,
      [m.id]: { ...m, latent: { ...m.latent, zahlungsneigungBp: 10_000 as never } },
    },
    mietvertraege: { ...basis.mietvertraege, MV1: { ...mv, kaltmieteCent: 20_000 as never } },
  };
  for (let i = 0; i < 12; i++) s = monatsSchritt(s, welt);
  const post = Object.fromEntries(
    Object.entries(s.posteingang).map(([id, n]) => [
      id,
      n.status === 'OFFEN' ? { ...n, status: 'VERFALLEN' as const, stoppt: false } : n,
    ]),
  );
  const stand: Spielstand = { ...s, posteingang: post };
  return {
    stand,
    envelope: {
      slot: 'auto',
      schemaVersion: stand.meta.schemaVersion,
      rulesVersion: stand.meta.rulesVersion,
      seed: stand.meta.seed,
      gespeichertMonat: stand.uhr.monat,
      gespeichertAm: '2026-12-05T10:00:00.000Z',
      snapshot: stand,
      pruefsumme: pruefsumme(stand),
    },
  };
}
