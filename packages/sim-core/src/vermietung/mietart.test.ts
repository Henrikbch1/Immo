import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';
import type { RegelStatisch } from '../regeln/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { bremen, MPB_GILT, MPB_GILT_NICHT, monate, startMitObjekt, tue } from '../testhelfer/bestand.ts';
import { baueWelt, type Welt } from '../welt/typen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { erwarteteBewerberBp } from './bewerber.ts';
import {
  fluktuationsZuschlagBp,
  gedeckelterAnstieg,
  type MietverlaufEingabe,
  mietartNachfrageBp,
  mietartVorschau,
  mieteNachJahren,
  staffelLaeuft,
  staffelStufen,
  stufeWirksam,
} from './mietart.ts';
import { pruefeErhoehung } from './mieterhoehung.ts';
import { mietgrenze } from './select.ts';
import type { MietartWahl, Mietvertrag } from './typen.ts';
import { bewerberSpringenAb } from './vertrag.ts';

const regel = (id: string, praefix: string, wert: number): RegelStatisch => ({
  id,
  thema: 'kappungsgrenze',
  arsPraefixe: [praefix],
  wert,
  einheit: 'bp',
  gueltigAb: monthIndex(2000, 1),
  prio: 0,
  quelle: 'Testquelle',
  status: 'BELEGT',
  stand: '2026-12-01',
});
const BUND = [regel('bund-kappung', '', 2_000)];
/** Angespannter Markt: Mietpreisbremse und gesenkte Kappungsgrenze. */
const ENG = baueWelt([bremen(MPB_GILT)], {
  regeln: [
    regel('hb-kappung', bremen().ars, 1_500),
    { ...regel('hb-mpb', bremen().ars, 1), thema: 'mietpreisbremse', einheit: 'flag' },
  ],
  bundesregeln: BUND,
});
const FREI = baueWelt([bremen(MPB_GILT_NICHT)], { bundesregeln: BUND });

const E1 = 'E1';
/** Leere Wohnung, Inserat mit der Art, Vertrag mit dem ersten Bewerber. */
function vermietet(welt: Welt, mietart: MietartWahl | undefined, mieteCent?: number): Spielstand {
  let s = startMitObjekt(welt);
  const id = Object.keys(s.einheiten)[0] as string;
  const { mvId: _mv, ...e } = s.einheiten[id] as Spielstand['einheiten'][string];
  s = {
    ...s,
    einheiten: { ...s.einheiten, [id]: { ...e, status: 'LEER_HERRICHTUNG' } },
    mietvertraege: {},
    mieter: {},
  };
  const kaltmieteCent = mieteCent ?? mietgrenze(s, welt, id).vergleichsmieteCent;
  s = tue(s, welt, {
    typ: 'inserieren',
    einheitId: id,
    kaltmieteCent,
    kanal: 'MAKLER',
    ...(mietart ? { mietart } : {}),
  });
  for (let i = 0; i < 12 && s.einheiten[id]?.bewerberIds.length === 0; i++) s = monate(s, welt, 1);
  return tue(s, welt, {
    typ: 'mietvertragSchliessen',
    einheitId: id,
    bewerberId: s.einheiten[id]?.bewerberIds[0] as string,
    kaltmieteCent,
    bkVorauszahlungCent: 15_000,
    kautionCent: 0,
    beginn: s.uhr.monat,
  });
}
const vertrag = (s: Spielstand) => Object.values(s.mietvertraege)[0] as Mietvertrag;
/** Mieter, der bleibt und zahlt: Die Prüfung gilt der Miete, nicht der Fluktuation. */
function treu(s: Spielstand, welt: Welt, bis: MonthIndex): Spielstand {
  let x = s;
  while (x.uhr.monat < bis) {
    x = monate(x, welt, 1);
    const mv = vertrag(x);
    const e = x.einheiten[mv.einheitId] as Spielstand['einheiten'][string];
    if (e.status === 'KUENDIGUNG') {
      const { kuendigung: _k, ...ohne } = mv;
      x = {
        ...x,
        einheiten: { ...x.einheiten, [e.id]: { ...e, status: 'AKTIV' } },
        mietvertraege: { ...x.mietvertraege, [mv.id]: ohne },
      };
    }
  }
  return x;
}

describe('Staffelmiete (§ 557a)', () => {
  it('Stufen in Euro mit einem Jahr Abstand, die erste ein Jahr nach Beginn', () => {
    expect(staffelStufen(324 as MonthIndex, 60_000, 1_500, 3)).toEqual([
      { ab: 336, kaltmieteCent: 61_500 },
      { ab: 348, kaltmieteCent: 63_000 },
      { ab: 360, kaltmieteCent: 64_500 },
    ]);
  });

  it('Der Vertrag übernimmt die Staffel aus dem Inserat, die Stufen greifen von selbst', () => {
    const s = vermietet(FREI, { art: 'STAFFEL', schrittCent: 2_000, jahre: 2 });
    const mv = vertrag(s);
    expect(mv).toMatchObject({
      art: 'STAFFEL',
      staffel: staffelStufen(mv.beginn, mv.kaltmieteCent, 2_000, 2),
    });
    const spaeter = treu(s, FREI, plusMonate(mv.beginn, 24));
    expect(vertrag(spaeter).kaltmieteCent).toBe(mv.kaltmieteCent + 4_000);
    expect(vertrag(spaeter).historie?.map((h) => h.ab)).toEqual([mv.beginn, mv.beginn + 12, mv.beginn + 24]);
    expect(pruefeInvarianten(spaeter)).toEqual([]);
  });

  it('Solange die Staffel läuft, ist § 558 gesperrt; ein Jahr nach der letzten Stufe nicht mehr', () => {
    const s = vermietet(FREI, { art: 'STAFFEL', schrittCent: 100, jahre: 1 });
    const mv = vertrag(s);
    const wegAm = (m: number) =>
      pruefeErhoehung(s, FREI, mv.id, plusMonate(mv.beginn, m)).wege.find(
        (w) => w.weg === 'VERGLEICHSMIETE_558',
      );
    expect(wegAm(23)?.grund).toBe('STAFFEL_VEREINBART');
    expect(wegAm(24)?.grund).not.toBe('STAFFEL_VEREINBART');
    expect(pruefeErhoehung(s, FREI, mv.id, mv.beginn).fruehesterVersand).toBe(mv.beginn + 24);
    expect(staffelLaeuft({ art: 'STAFFEL' }, mv.beginn)).toBe(true);
  });

  it('Mietpreisbremse: Eine Stufe über der Grenze wirkt nur bis zur Grenze, die alte Miete bleibt', () => {
    expect(stufeWirksam({ grenzeCent: null }, cents(100), cents(500))).toBe(500);
    expect(stufeWirksam({ grenzeCent: cents(300) }, cents(100), cents(500))).toBe(300);
    expect(stufeWirksam({ grenzeCent: cents(80) }, cents(100), cents(500))).toBe(100);
    const s = vermietet(ENG, { art: 'STAFFEL', schrittCent: 50_000, jahre: 1 });
    const mv = vertrag(s);
    const nach = treu(s, ENG, plusMonate(mv.beginn, 12));
    const grenze = mietgrenze(nach, ENG, mv.einheitId).grenzeCent as number;
    expect(vertrag(nach).kaltmieteCent).toBeLessThan(mv.kaltmieteCent + 50_000);
    expect(Math.abs(vertrag(nach).kaltmieteCent - grenze) / grenze).toBeLessThan(0.02);
    const meldung = Object.values(nach.posteingang).find((n) => n.code === 'MIETERHOEHUNG_WIRKT');
    expect(meldung?.params.vereinbartCent).toBe(mv.kaltmieteCent + 50_000);
  });

  it('lehnt Beträge und Laufzeiten ohne Sinn ab, ohne den Stand zu ändern', () => {
    const s = startMitObjekt(FREI);
    const id = Object.keys(s.einheiten)[0] as string;
    const leer = {
      ...s,
      einheiten: { ...s.einheiten, [id]: { ...s.einheiten[id], status: 'LEER_HERRICHTUNG' } },
    } as Spielstand;
    const fehler = (mietart: MietartWahl) =>
      validieren(
        leer,
        befehl(leer, {
          typ: 'inserieren',
          einheitId: id,
          kaltmieteCent: 50_000,
          kanal: 'SELBST',
          mietart,
        } as BefehlDaten),
        FREI,
      )?.code;
    expect(fehler({ art: 'STAFFEL', schrittCent: 0, jahre: 3 })).toBe('STAFFEL_UNGUELTIG');
    expect(fehler({ art: 'STAFFEL', schrittCent: 1_000, jahre: 11 })).toBe('STAFFEL_UNGUELTIG');
    expect(fehler({ art: 'STAFFEL', schrittCent: 1_000, jahre: 1.5 })).toBe('STAFFEL_UNGUELTIG');
    expect(fehler({ art: 'STAFFEL', schrittCent: 1_000, jahre: 10 })).toBeUndefined();
  });
});

describe('Indexmiete (§ 557b)', () => {
  it('Der Vertrag merkt sich den Preisindex bei Abschluss; nach einem Jahr ist die Anpassung möglich', () => {
    const s = vermietet(FREI, { art: 'INDEX' });
    const mv = vertrag(s);
    expect(mv.art).toBe('INDEX');
    expect(mv.indexBasis).toBeGreaterThan(0);
    const spaeter = treu(s, FREI, plusMonate(mv.beginn, 24));
    const p = pruefeErhoehung(spaeter, FREI, mv.id, spaeter.uhr.monat);
    expect(p.index?.fruehesterVersand).toBe(spaeter.uhr.monat);
    expect(p.wege.find((w) => w.weg === 'INDEX_557B')?.zulaessig).toBe(true);
  });

  it('Deckel (Haufe, 17.12.2026): Bei fünf Prozent Teuerung steigt die Miete um vier Prozent', () => {
    expect(gedeckelterAnstieg(0.05, 12)).toBeCloseTo(0.04, 10);
    expect(gedeckelterAnstieg(0.03, 12)).toBeCloseTo(0.03, 10);
    expect(gedeckelterAnstieg(0.05, 24)).toBeCloseTo(0.05, 10);
  });

  it('Der Deckel gilt nur in Gebieten mit gesenkter Kappungsgrenze und erst ab 2027', () => {
    const in_ = (welt: Welt, stichtag: MonthIndex) => {
      const s = vermietet(welt, { art: 'INDEX' });
      const mv = { ...vertrag(s), beginn: plusMonate(stichtag, -12), indexBasis: 1_000_000 };
      const x = {
        ...s,
        mietvertraege: { [mv.id]: mv },
        makro: { ...s.makro, vpiIdx: 1_050_000 },
      } as Spielstand;
      return { p: pruefeErhoehung(x, welt, mv.id, stichtag).index, miete: mv.kaltmieteCent };
    };
    const eng = in_(ENG, monthIndex(2028, 1));
    expect(eng.p?.mieteCent).toBe(Math.round(eng.miete * 1.04));
    expect(eng.p?.ohneDeckelCent).toBe(Math.round(eng.miete * 1.05));
    const frei = in_(FREI, monthIndex(2028, 1));
    expect(frei.p?.mieteCent).toBe(Math.round(frei.miete * 1.05));
    expect(frei.p?.ohneDeckelCent).toBeUndefined();
    expect(in_(ENG, monthIndex(2026, 12)).p?.ohneDeckelCent).toBeUndefined();
  });
});

describe('Nachfrage und Bleiben', () => {
  it('Staffel und Index kosten Bewerber, je höher die Staffel, desto mehr', () => {
    expect(mietartNachfrageBp(undefined, 60_000)).toBe(0);
    expect(mietartNachfrageBp({ art: 'STAFFEL', schrittCent: 1_200, jahre: 3 }, 60_000)).toBe(-600);
    expect(mietartNachfrageBp({ art: 'STAFFEL', schrittCent: 60_000, jahre: 3 }, 60_000)).toBe(-9_000);
    const args = {
      kaltmieteCent: cents(60_000),
      vergleichsmieteCent: cents(60_000),
      leerstandBp: 200,
      kanal: 'SELBST' as const,
    };
    expect(erwarteteBewerberBp({ ...args, mietart: { art: 'INDEX' } })).toBeLessThan(
      erwarteteBewerberBp(args),
    );
  });

  it('Mieter gehen eher, wenn Staffel oder Index die Miete über die Vergleichsmiete heben', () => {
    expect(fluktuationsZuschlagBp({ art: 'STANDARD', kaltmieteCent: cents(90_000) }, 60_000)).toBe(0);
    expect(fluktuationsZuschlagBp({ art: 'INDEX', kaltmieteCent: cents(60_000) }, 60_000)).toBe(0);
    expect(fluktuationsZuschlagBp({ art: 'STAFFEL', kaltmieteCent: cents(66_000) }, 60_000)).toBe(5_000);
  });
});

describe('Vorschau über fünf Jahre', () => {
  const basis: MietverlaufEingabe = {
    kaltmieteCent: 60_000,
    vergleichsmieteCent: 60_000,
    grenzeCent: null,
    kappungBp: 2_000,
    indexDeckel: false,
    anstiegBp: 200,
    jahre: 5,
  };

  it('Index folgt der Teuerung, die Staffel nicht, Standard hinkt der Vergleichsmiete hinterher', () => {
    expect(mieteNachJahren({ art: 'INDEX' }, basis)).toBe(
      Math.round(60_000 * 1.02 * 1.02 * 1.02 * 1.02 * 1.02),
    );
    expect(mieteNachJahren({ art: 'STAFFEL', schrittCent: 1_000, jahre: 3 }, basis)).toBe(63_000);
    const standard = mieteNachJahren(undefined, basis);
    expect(standard).toBeGreaterThan(60_000);
    expect(standard).toBeLessThanOrEqual(mieteNachJahren({ art: 'INDEX' }, basis));
  });

  it('Property: Der Deckel erhöht nie, und keine Art senkt die Miete', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000 }),
        fc.integer({ min: 30_000, max: 120_000 }),
        fc.integer({ min: 100, max: 10_000 }),
        fc.integer({ min: 1, max: 10 }),
        (anstiegBp, vergleichsmieteCent, schrittCent, jahre) => {
          const e = { ...basis, anstiegBp, vergleichsmieteCent };
          const ohne = mieteNachJahren({ art: 'INDEX' }, e);
          const mit = mieteNachJahren({ art: 'INDEX' }, { ...e, indexDeckel: true });
          expect(mit).toBeLessThanOrEqual(ohne);
          for (const w of [undefined, { art: 'INDEX' }, { art: 'STAFFEL', schrittCent, jahre }] as const)
            expect(mieteNachJahren(w, e)).toBeGreaterThanOrEqual(60_000);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('nennt die erste Stufe über der heutigen Mietpreisbremse', () => {
    const s = startMitObjekt(ENG);
    const g = mietgrenze(s, ENG, E1);
    const miete = (g.grenzeCent as number) - 1_500;
    const v = mietartVorschau(s, ENG, E1, miete, { art: 'STAFFEL', schrittCent: 1_000, jahre: 3 });
    expect(v.stufeUeberGrenze).toBe(2);
    expect(v.indexDeckel).toBe(true);
    expect(v.zeilen).toHaveLength(3);
    expect(mietartVorschau(s, FREI, E1, miete, null)).toMatchObject({
      stufeUeberGrenze: null,
      indexDeckel: false,
    });
  });
});

describe('Laufendes Inserat ändern', () => {
  it('Höhere Miete oder andere Art: Die Bewerber springen ab. Günstiger: Sie bleiben', () => {
    const alt = {
      inserat: { kaltmieteCent: cents(60_000), kanal: 'SELBST' as const, ab: 1 as MonthIndex },
      bewerberIds: ['B1'],
    };
    expect(bewerberSpringenAb(alt, { kaltmieteCent: 60_000 })).toBe(false);
    expect(bewerberSpringenAb(alt, { kaltmieteCent: 55_000 })).toBe(false);
    expect(bewerberSpringenAb(alt, { kaltmieteCent: 61_000 })).toBe(true);
    expect(bewerberSpringenAb(alt, { kaltmieteCent: 60_000, mietart: { art: 'INDEX' } })).toBe(true);
    expect(bewerberSpringenAb({ ...alt, bewerberIds: [] }, { kaltmieteCent: 61_000 })).toBe(false);
  });
});
