/**
 * Spielstand für E2E: Objekt O1 im Bestand (Kauf ohne Darlehen) mit leerer Einheit E1, in der echten Welt der App.
 * Wird als Speicherstand in IndexedDB gelegt, so entfällt der lange Kaufweg; der Kaufweg selbst prüft `kauf.spec.ts`.
 */
import {
  type Angebot,
  aktiveAngebotIds,
  anwenden,
  type BefehlDaten,
  befehl,
  bp,
  bucheSofort,
  cents,
  jahrVon,
  type Mangel,
  monatsSchritt,
  monatVon,
  neuesSpiel,
  type Objekt,
  plusMonate,
  pruefsumme,
  type Schadenfall,
  type Spielstand,
  STELLEN,
  validieren,
  type Weg,
} from '@immo/sim-core';
import { portfolioFixture } from '../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { weltDerApp } from '../src/spiel/welt.ts';

const SEED = '5eed0000000000000000000000000c03';

/** Spielstand in der Hülle, die der Speicher erwartet. */
function huelle(stand: Spielstand): Record<string, unknown> {
  return {
    slot: 'auto',
    schemaVersion: stand.meta.schemaVersion,
    rulesVersion: stand.meta.rulesVersion,
    seed: stand.meta.seed,
    gespeichertMonat: stand.uhr.monat,
    gespeichertAm: '2026-12-05T10:00:00.000Z',
    snapshot: stand,
    pruefsumme: pruefsumme(stand),
  };
}

/** Wie `standMitLeererEinheit(VERSTECKT)`, aber die Feuchte hat sich schon gezeigt. */
export function standMitFeuchte(): Record<string, unknown> {
  const { stand } = standMitLeererEinheit(VERSTECKT);
  const o = stand.objekte.O1 as Objekt;
  const maengel = (o.maengel ?? []).map((m) =>
    m.code === 'FEUCHTE'
      ? { ...m, status: 'AKUT' as const, entdeckt: { monat: stand.uhr.monat, durch: 'SELBST' as const } }
      : m,
  );
  return huelle({ ...stand, objekte: { ...stand.objekte, O1: { ...o, maengel } } });
}

/** Mängel, die schon vor dem Kauf im Objekt stecken und die der Käufer nicht geprüft hat (ZF). */
export const VERSTECKT: readonly Mangel[] = [
  { code: 'GEWERK', kostenCent: cents(960_000), bauteil: 'HEIZUNG' },
  { code: 'FEUCHTE', kostenCent: cents(720_000) },
];

export function standMitLeererEinheit(maengel?: readonly Mangel[]): {
  stand: Spielstand;
  envelope: Record<string, unknown>;
} {
  const welt = weltDerApp();
  const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), welt);
  let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
    art: 'START',
    betragCent: 2_000_000_00,
  });
  const region = Object.keys(s.regionen)[0] as string;
  const angebotId = aktiveAngebotIds(s, region)[0] as string;
  if (maengel) {
    const a = s.angebote[angebotId] as Angebot;
    const mit = { ...a, wahr: { ...a.wahr, maengel: [...maengel] } };
    s = { ...s, angebote: { ...s.angebote, [angebotId]: mit } };
  }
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
  return { stand, envelope: huelle(stand) };
}

/**
 * Spielstand mit vermieteter Einheit E1 (Bestandsmieter), ein Jahr nach dem Kauf: Sperrfristen der Mieterhöhung sind
 * erfüllt. Die Miete wird niedrig gesetzt, damit Spielraum bis zur Vergleichsmiete bleibt; der Mieter zahlt zuverlässig.
 */
export function standMitMieter(regionId?: string): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const basis = (() => {
    // Wie `standMitLeererEinheit` bis zur Übergabe, aber der Bestandsmieter bleibt.
    let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
      art: 'START',
      betragCent: 2_000_000_00,
    });
    // Ohne Angabe die erste Region (Bremen, R01); `R09` ist Delmenhorst (Niedersachsen, ohne Landesregel zur Kappung).
    const region = regionId ?? (Object.keys(s.regionen)[0] as string);
    const angebotId = aktiveAngebotIds(s, region)[0];
    if (!angebotId) throw new Error(`E2E-Stand: kein Angebot in ${region}`);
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
  return verpacke(entsperrePost(s));
}

/** Offene Nachrichten würden „Weiter“ anhalten: für E2E als verfallen markieren. */
export function entsperrePost(s: Spielstand): Spielstand {
  const post = Object.fromEntries(
    Object.entries(s.posteingang).map(([id, n]) => [
      id,
      n.status === 'OFFEN' ? { ...n, status: 'VERFALLEN' as const, stoppt: false } : n,
    ]),
  );
  return { ...s, posteingang: post };
}

export function verpacke(stand: Spielstand): { stand: Spielstand; envelope: Record<string, unknown> } {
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
 * Mieter im Zahlungsverzug (Test-Hook für die Störung): Zahlungsneigung und -fähigkeit null, damit der nächste
 * Monatswechsel sicher ohne Zahlung endet und die Entscheidungsnachricht kommt.
 */
export function standMitSaeumigemMieter(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const { stand } = standMitMieter();
  const mv = stand.mietvertraege.MV1;
  const m = mv ? stand.mieter[mv.mieterId] : undefined;
  if (!mv || !m) throw new Error('E2E-Stand: kein Mieter');
  return verpacke({
    ...stand,
    mieter: {
      ...stand.mieter,
      [m.id]: {
        ...m,
        latent: { ...m.latent, zahlungsneigungBp: 0 as never, zahlungsfaehigkeitBp: 0 as never },
      },
    },
  });
}

/** Mieter hat gekündigt, der Auszug ist fällig und geschieht mit dem nächsten Monatswechsel (Mieterwechsel). */
export function standMitKuendigung(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const { stand } = standMitMieter();
  const mv = stand.mietvertraege.MV1;
  const e = stand.einheiten.E1;
  if (!mv || !e) throw new Error('E2E-Stand: kein Mieter');
  const auszug = stand.uhr.monat as never;
  return verpacke({
    ...stand,
    einheiten: { ...stand.einheiten, E1: { ...e, status: 'KUENDIGUNG', seit: stand.uhr.monat } },
    mietvertraege: { ...stand.mietvertraege, MV1: { ...mv, kuendigung: { durch: 'MIETER', auszug } } },
  });
}

/**
 * Vermietete Eigentumswohnung kurz vor dem Jahreswechsel (Dezember): Mit „Weiter“ kommt die Aufgabe zur
 * Nebenkostenabrechnung des Vorjahres. Die WEG hat einen Antrag zur Sonderumlage, über den die Versammlung im
 * Februar abstimmt; fällig wird sie drei Monate später.
 */
/**
 * Januar im zweiten Jahr: Im ersten hast du mehrere Angebote besichtigt, eines abgesagt und keines gekauft. Der Jahresbericht des
 * zweiten Jahres löst auf, was daraus wurde (Z26).
 */
export function standMitAufloesungen(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const tue = (x: Spielstand, d: BefehlDaten) => anwenden(x, befehl(x, d), welt);
  let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
    art: 'START',
    betragCent: 2_000_000_00,
  });
  const start = jahrVon(s.uhr.monat);
  const versuche = (d: BefehlDaten) => {
    if (validieren(s, befehl(s, d), welt) === null) s = tue(s, d);
  };
  while (jahrVon(s.uhr.monat) === start) {
    for (const angebotId of Object.keys(s.wissen)) {
      if (s.wissen[angebotId]?.rundgang?.offenSeit === undefined) continue;
      // Alles angesehen, nichts angestrichen: So bleibt Übersehenes für den Rückblick.
      for (const stelle of STELLEN) versuche({ typ: 'stelleAnsehen', angebotId, stelle });
      versuche({ typ: 'rundgangBeenden', angebotId });
      if (Object.keys(s.deals).length === 0) {
        versuche({ typ: 'dealStarten', angebotId });
        versuche({ typ: 'dealAbbrechen', dealId: 'D1' });
      }
    }
    // Besichtigt wird, so viel die Zeit im Monat hergibt.
    for (const region of Object.keys(s.regionen).slice(0, 4))
      for (const angebotId of aktiveAngebotIds(s, region)) versuche({ typ: 'besichtigungBuchen', angebotId });
    s = monatsSchritt(s, welt);
  }
  const jahr = start + 2;
  for (let i = 0; i < 30 && jahrVon(s.uhr.monat) < jahr; i++) s = monatsSchritt(s, welt);
  return verpacke(entsperrePost(s));
}

export function standVorJahreswechsel(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  let s = standMitMieter().stand;
  for (let i = 0; i < 14 && monatVon(s.uhr.monat) !== 12; i++) s = monatsSchritt(s, welt);
  s = entsperrePost(s);
  const weg = Object.values(s.weg)[0] as Weg | undefined;
  if (!weg) throw new Error('E2E-Stand: keine WEG am Objekt');
  // Die Id `B-<Jahr>` verhindert einen zweiten, zufälligen Vorschlag der Gemeinschaft für dasselbe Jahr.
  const versammlung = plusMonate(s.uhr.monat, 2);
  const neu: Weg = {
    ...weg,
    beschluesse: [
      ...weg.beschluesse,
      {
        id: `B-${jahrVon(versammlung)}`,
        art: 'SONDERUMLAGE',
        betragGesamtCent: weg.ruecklageSollCent,
        versammlung,
        faelligMonat: plusMonate(versammlung, 3),
      },
    ],
  };
  return verpacke({ ...s, weg: { ...s.weg, [weg.id]: neu } });
}

/**
 * Spielstand mit zwei offenen Schäden an O1: Leitungswasser (die Police der Gemeinschaft deckt es) und Starkregen (ohne
 * Elementarschutz nicht versichert). Die Ereignisse zu den Schäden entstehen mit dem nächsten Monatsschritt (E-27, E-29).
 */
export function standMitSchaeden(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const basis = standMitMieter().stand;
  const monat = basis.uhr.monat;
  const schaden = (id: string, gefahr: Schadenfall['gefahr'], betragCent: number): Schadenfall => ({
    id,
    gefahr,
    objektId: 'O1',
    betragCent: betragCent as never,
    monat,
    status: 'ENTSTANDEN',
    meldefristMonat: plusMonate(monat, 2),
  });
  const stand: Spielstand = {
    ...basis,
    versicherung: {
      ...basis.versicherung,
      schaeden: {
        ...basis.versicherung.schaeden,
        'SCH-E2E-1': schaden('SCH-E2E-1', 'LEITUNGSWASSER', 3_000_00),
        'SCH-E2E-2': schaden('SCH-E2E-2', 'STARKREGEN', 8_000_00),
      },
    },
  };
  return verpacke(stand);
}

/**
 * Spielstand mit einem gekauften Mehrfamilienhaus O1 (Kauf ohne Darlehen, Bestandsmieter je vermieteter Einheit), im
 * Dezember kurz vor dem Jahreswechsel. Das Haus kommt aus dem Angebot der Welt der App.
 */
export function standMitMfh(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const tue = (x: Spielstand, d: BefehlDaten) => anwenden(x, befehl(x, d), welt);
  let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
    art: 'START',
    betragCent: 2_000_000_00,
  });
  const region = Object.keys(s.regionen)[0] as string;
  const angebotId = aktiveAngebotIds(s, region).find((id) => s.angebote[id]?.objektart === 'MFH');
  if (!angebotId) throw new Error(`E2E-Stand: kein Mehrfamilienhaus-Angebot in ${region}`);
  s = tue(s, { typ: 'dealStarten', angebotId });
  s = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: s.angebote[angebotId]?.preisCent as number });
  for (let i = 0; i < 10 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, welt);
  s = tue(s, { typ: 'beurkunden', dealId: 'D1' });
  for (let i = 0; i < 10 && !s.objekte.O1; i++) s = monatsSchritt(s, welt);
  if (!s.objekte.O1) throw new Error('E2E-Stand: Objekt wurde nicht übergeben');
  for (let i = 0; i < 14 && monatVon(s.uhr.monat) !== 12; i++) s = monatsSchritt(s, welt);
  return verpacke(entsperrePost(s));
}

/** Spielstand mit `n` Mehrfamilienhäusern (Kopien eines echten Kaufs, rund fünf Einheiten je Haus) für die Portfolio-Übersicht. */
export function standPortfolio(n: number): { stand: Spielstand; envelope: Record<string, unknown> } {
  return verpacke(entsperrePost(portfolioFixture(n, undefined, weltDerApp()).s));
}

/** Ein Mehrfamilienhaus mit Darlehen über drei Viertel des Preises, `jahre` Jahre nach der Übergabe (Wertentwicklung, Dokumente). */
export function standNachJahren(jahre: number): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const { s: roh } = portfolioFixture(1, undefined, welt);
  const o = roh.objekte.O1 as Objekt;
  const betrag = cents(Math.round((o.kaufpreisCent * 3) / 4 / 100_000) * 100_000);
  let s: Spielstand = bucheSofort(
    {
      ...roh,
      objekte: { ...roh.objekte, O1: { ...o, darlehenIds: ['K1'] } },
      darlehen: {
        K1: {
          id: 'K1',
          bankId: 'B1',
          dealId: o.dealId,
          objektId: 'O1',
          ursprungCent: betrag,
          restschuldCent: betrag,
          sollzinsBp: bp(390),
          anfTilgungBp: bp(200),
          rateCent: cents(Math.round((betrag * 590) / 10_000 / 12)),
          bindungEnde: plusMonate(o.nlw, 120),
          auszahlung: o.nlw,
          status: 'AUSGEZAHLT',
        },
      },
    },
    { art: 'DARLEHEN_AUSZAHLUNG', betragCent: betrag, objektId: 'O1' },
  );
  for (let i = 0; i < jahre * 12; i++) s = monatsSchritt(s, welt);
  return verpacke(entsperrePost(s));
}

/** Neues Spiel ein Jahr nach dem Start, in dem gerade Kurzarbeit angekündigt wurde (Z29 T7). */
export function standMitKurzarbeit(): Record<string, unknown> {
  const welt = weltDerApp();
  let s = neuesSpiel({ profilId: 'S1', seed: SEED, welt, leben: true });
  for (let i = 0; i < 13; i++) s = monatsSchritt(s, welt);
  const katalogId = 'E-P3-kurzarbeit';
  const id = `EV-${s.uhr.monat}-${katalogId}-spielerId=S1`;
  const frist = plusMonate(s.uhr.monat, 1);
  const refs = { spielerId: 'S1' };
  return huelle({
    ...entsperrePost(s),
    ereignisse: {
      ...s.ereignisse,
      instanzen: {
        [id]: {
          id,
          katalogId,
          kontextRefs: refs,
          erzeugtMonat: s.uhr.monat,
          fristMonat: frist,
          status: 'OFFEN',
          nachrichtId: 'N-LEBEN',
          params: {},
        },
      },
    },
    posteingang: {
      ...entsperrePost(s).posteingang,
      'N-LEBEN': {
        id: 'N-LEBEN',
        code: 'EREIGNIS',
        monat: s.uhr.monat,
        params: { katalogId, instanzId: id, ...refs },
        gelesen: false,
        stoppt: true,
        optionen: ['sparen', 'weiter'],
        status: 'OFFEN',
        frist,
      },
    },
  });
}

/** Kauf D1 kurz vor dem Notartermin: Einigung und Entwurf liegen vor (Z27 T4). */
export function standVorNotar(art: 'ETW' | 'MFH' = 'ETW'): {
  stand: Spielstand;
  envelope: Record<string, unknown>;
} {
  const welt = weltDerApp();
  const tue = (x: Spielstand, d: BefehlDaten) => anwenden(x, befehl(x, d), welt);
  let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
    art: 'START',
    betragCent: 5_000_000_00,
  });
  const angebotId = aktiveAngebotIds(s, Object.keys(s.regionen)[0] as string).find(
    (id) => s.angebote[id]?.objektart === art,
  );
  const preisCent = angebotId ? s.angebote[angebotId]?.preisCent : undefined;
  if (!angebotId || preisCent === undefined) throw new Error(`E2E-Stand: kein Angebot der Art ${art}`);
  s = tue(s, { typ: 'dealStarten', angebotId });
  s = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent });
  for (let i = 0; i < 10 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, welt);
  if (s.deals.D1?.unter !== 'TERMIN') throw new Error('E2E-Stand: kein Notartermin');
  return verpacke(entsperrePost(s));
}
