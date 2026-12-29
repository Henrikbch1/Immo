/** Einzelne Abschlussbedingungen und Auswahl der Entscheidungen (Z21 T10, gezielt gegen überlebende Mutanten). */
import { describe, expect, it } from 'vitest';
import type { Befehl } from '../befehle/befehle.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, reichesSpiel, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { challengeErgebnis, challengeKennzahlen, challengeStarten, challengeStatus } from './logik.ts';
import { challengeEntscheidungen } from './select.ts';
import type { AbschlussBedingung, ChallengeKern } from './typen.ts';

const WELT = weltMit(MPB_GILT);

function kern(...abschluss: AbschlussBedingung[]): ChallengeKern {
  return { id: 'CB', szenario: 'x', fristMonate: 4, abschluss, ironmanErlaubt: false };
}
function start(s: Spielstand, c: ChallengeKern): Spielstand {
  return challengeStarten(s, c, { ironman: false, seedFix: 'saat' });
}
function bedingung(s: Spielstand) {
  const lauf = s.meta.challenge;
  if (!lauf) throw new Error('kein Lauf');
  return challengeStatus(s, lauf).bedingungen[0];
}
const plus = (s: Spielstand, n: number): Spielstand => ({
  ...s,
  uhr: { ...s.uhr, monat: (s.uhr.monat + n) as MonthIndex },
});

describe('Start', () => {
  it('Lauf mit Frist, Befehlsindex, sortierten Objekten und kopierten Bedingungen', () => {
    const c = kern({ typ: 'OBJEKT_GEHALTEN' });
    const s0 = startMitObjekt(WELT);
    const s = start(s0, c);
    expect(s.meta.challenge).toEqual({
      id: 'CB',
      start: s0.uhr.monat,
      ende: s0.uhr.monat + 3,
      befehleAb: s0.befehlslog.length,
      objekte: Object.keys(s0.objekte).sort(),
      ironman: false,
      abschluss: c.abschluss,
    });
    expect(s.befehlslog).toBe(s0.befehlslog);
  });
});

describe('Bedingungen', () => {
  it('ANSCHLUSS_VEREINBART: über vereinbarten Anschluss, Historie oder die Nachricht', () => {
    const c = kern({ typ: 'ANSCHLUSS_VEREINBART' });
    const s = start(standMitDarlehen(WELT, 10), c);
    expect(bedingung(s)).toEqual({ typ: 'ANSCHLUSS_VEREINBART', erfuellt: false, verletzt: false });
    const [id, d] = Object.entries(s.darlehen)[0] ?? [];
    if (!id || !d) throw new Error('Darlehen');
    const mit = (x: object): Spielstand => ({ ...s, darlehen: { ...s.darlehen, [id]: { ...d, ...x } } });
    expect(bedingung(mit({ anschluss: {} }))?.erfuellt).toBe(true);
    expect(bedingung(mit({ anschlussHistorie: [{}] }))?.erfuellt).toBe(true);
    expect(bedingung(mit({ anschlussHistorie: [] }))?.erfuellt).toBe(false);
    const post = {
      ...s,
      posteingang: { ...s.posteingang, N9: { code: 'ANSCHLUSS_WIRKT', params: {} } },
    } as never;
    expect(bedingung(post)?.erfuellt).toBe(true);
    const andere = {
      ...s,
      posteingang: { ...s.posteingang, N9: { code: 'KRISE_ENDE', params: {} } },
    } as never;
    expect(bedingung(andere)?.erfuellt).toBe(false);
  });

  it('ZUSAGE_NACH_ABSAGE: braucht eine Absage und ein Darlehen', () => {
    const c = kern({ typ: 'ZUSAGE_NACH_ABSAGE' });
    const s = start(standMitDarlehen(WELT, 1), c);
    const absage = { A9: { entscheidung: { typ: 'ABSAGE' } } };
    const zusage = { A9: { entscheidung: { typ: 'ZUSAGE' } } };
    expect(bedingung({ ...s, bank: { ...s.bank, antraege: absage } } as never)?.erfuellt).toBe(true);
    expect(bedingung({ ...s, bank: { ...s.bank, antraege: zusage } } as never)?.erfuellt).toBe(false);
    expect(bedingung({ ...s, darlehen: {}, bank: { ...s.bank, antraege: absage } } as never)?.erfuellt).toBe(
      false,
    );
  });

  it('GUTACHTEN_VORHANDEN: erst ab dem Monat, in dem es fertig ist', () => {
    const c = kern({ typ: 'GUTACHTEN_VORHANDEN' });
    const s = start(startMitObjekt(WELT), c);
    const mit = (fertig: number) =>
      ({ ...s, verkauf: { ...s.verkauf, gutachten: { G1: { fertig } } } }) as never as Spielstand;
    expect(bedingung(s)?.erfuellt).toBe(false);
    expect(bedingung(mit(s.uhr.monat))?.erfuellt).toBe(true);
    expect(bedingung(mit(s.uhr.monat + 1))?.erfuellt).toBe(false);
  });

  it('KONTO_NIE_NEGATIV: Minus vor dem Start zählt nicht, danach sofort', () => {
    const c = kern({ typ: 'KONTO_NIE_NEGATIV' });
    const s = start(reichesSpiel(WELT), c);
    const h = (monat: number, kontostandCent: number) => ({ monat, kontostandCent });
    const vorher = { ...s, historie: [h(s.uhr.monat - 1, -5)] } as never as Spielstand;
    expect(bedingung(vorher)).toEqual({ typ: 'KONTO_NIE_NEGATIV', erfuellt: false, verletzt: false });
    expect(bedingung(plus(vorher, 5))).toEqual({
      typ: 'KONTO_NIE_NEGATIV',
      erfuellt: true,
      verletzt: false,
    });
    const nachher = { ...s, historie: [h(s.uhr.monat, -1)] } as never as Spielstand;
    expect(bedingung(nachher)?.verletzt).toBe(true);
    const null0 = {
      ...s,
      historie: [h(s.uhr.monat, 0)],
      konten: { ...s.konten, giroCent: cents(0) },
    } as never as Spielstand;
    expect(bedingung(null0)?.verletzt).toBe(false);
  });

  it('OBJEKT_GEHALTEN: Verkauf verletzt sofort, sonst erfüllt erst nach der Frist', () => {
    const c = kern({ typ: 'OBJEKT_GEHALTEN' });
    const s = start(startMitObjekt(WELT), c);
    expect(bedingung(s)).toEqual({ typ: 'OBJEKT_GEHALTEN', erfuellt: false, verletzt: false });
    expect(bedingung(plus(s, 3))?.erfuellt).toBe(false);
    expect(bedingung(plus(s, 4))?.erfuellt).toBe(true);
    expect(bedingung({ ...s, objekte: {} })).toEqual({
      typ: 'OBJEKT_GEHALTEN',
      erfuellt: false,
      verletzt: true,
    });
  });

  it('Lernziel-Bedingung mit Sorgfalt: Prüfschritte vor dem Kauf', () => {
    const c = kern({ typ: 'PRUEFSCHRITTE_VOR_KAUF' });
    expect(bedingung(start(reichesSpiel(WELT), c))?.erfuellt).toBe(false);
  });
});

describe('Status und Ergebnis', () => {
  it('Frist: LAEUFT bis einschließlich Ende, danach VERFEHLT; Restmonate zählen den laufenden mit', () => {
    const c = kern({ typ: 'NKA_ZUGEGANGEN' });
    const s = start(startMitObjekt(WELT), c);
    expect(challengeErgebnis(s, WELT, c)?.restMonate).toBe(4);
    expect(challengeErgebnis(plus(s, 3), WELT, c)).toMatchObject({
      status: 'LAEUFT',
      restMonate: 1,
      erreicht: false,
    });
    expect(challengeErgebnis(plus(s, 4), WELT, c)).toMatchObject({ status: 'VERFEHLT', restMonate: 0 });
    expect(challengeErgebnis(plus(s, 9), WELT, c)?.restMonate).toBe(0);
  });

  it('ein festgehaltener Ausgang gilt, auch wenn der Stand später anders aussieht', () => {
    const c = kern({ typ: 'OBJEKT_GEHALTEN' });
    const s = start(startMitObjekt(WELT), c);
    const lauf = s.meta.challenge;
    if (!lauf) throw new Error('Lauf');
    const fest = {
      ...s,
      meta: {
        ...s.meta,
        challenge: { ...lauf, ausgang: { status: 'ERREICHT' as const, monat: s.uhr.monat } },
      },
    };
    expect(challengeErgebnis({ ...fest, objekte: {} }, WELT, c)).toMatchObject({
      status: 'ERREICHT',
      erreicht: true,
    });
  });

  it('Kennzahlen: Konto und Restschuld aus dem Stand, Cashflow je Monat über die gespielten Monate', () => {
    const s = standMitDarlehen(WELT, 3);
    const k = challengeKennzahlen(s, WELT);
    expect(k.map((x) => x.wert).slice(1, 3)).toEqual([
      s.konten.giroCent,
      Object.values(s.darlehen).reduce((a, d) => a + d.restschuldCent, 0),
    ]);
    expect(k[3]?.zeitbezug).toBe('MONAT');
    const c = kern({ typ: 'OBJEKT_GEHALTEN' });
    const mit = start(s, c);
    expect(challengeKennzahlen(plus(mit, 2), WELT)[0]?.einheit).toBe('EUR');
  });
});

describe('Entscheidungen', () => {
  it('ohne Lauf leer; Lesen, Einstellen, Notieren und Ziele zählen nicht', () => {
    const b = (typ: string, i: number) => ({ id: `0-${i}`, monat: 0, typ }) as never as Befehl;
    const typen = [
      'nachrichtLesen',
      'hilfestufeSetzen',
      'monatsberichtSetzen',
      'reserveSchwelleSetzen',
      'merken',
      'entmerken',
      'merkNotiz',
      'suchauftragAnlegen',
      'suchauftragAendern',
      'suchauftragLoeschen',
      'tagebuchNotiz',
      'zielSetzen',
      'zielAendern',
      'debriefPausieren',
      'debriefUeberspringen',
      'kaufangebotAbgeben',
    ];
    const s = start(reichesSpiel(WELT), kern({ typ: 'OBJEKT_GEHALTEN' }));
    const log = [b('lebenshaltungAnpassen', 99), ...typen.map(b)];
    const lauf = s.meta.challenge;
    if (!lauf) throw new Error('Lauf');
    const x = { ...s, befehlslog: log, meta: { ...s.meta, challenge: { ...lauf, befehleAb: 1 } } };
    expect(challengeEntscheidungen(x).map((e) => e.typ)).toEqual(['kaufangebotAbgeben']);
    const { challenge: _weg, ...ohne } = x.meta;
    expect(challengeEntscheidungen({ ...x, meta: ohne })).toEqual([]);
  });
});
