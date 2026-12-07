import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BefehlFehler, befehl, validieren } from '../befehle/befehle.ts';
import { bp, cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { type DeckungsZustand, POLICE_FUER_GEFAHR, pruefeDeckung, summenQuoteBp } from './deckung.ts';
import { deckungsErklaerung } from './erklaerung.ts';
import { deckungsVorschau, policenVonObjekt, schaedenVonObjekt } from './select.ts';
import {
  GEFAHREN,
  type Gefahr,
  POLICE_ARTEN,
  type Police,
  type PoliceArt,
  type Schadenfall,
} from './typen.ts';

const T = monthIndex(2026, 12);
const NEUWERT = cents(16_250_000);
const Z: DeckungsZustand = { monat: T, leerstandMonate: 0, leerstandGemeldet: false, neuwertCent: NEUWERT };

function police(art: PoliceArt, o: Partial<Police> = {}): Police {
  return {
    id: `P-O1-${art}`,
    objektId: 'O1',
    art,
    abgeschlossenMonat: monthIndex(2025, 1),
    praemieJahrCent: cents(10_000),
    selbstbehaltCent: cents(50_000),
    summeCent: NEUWERT,
    umlagefaehig: true,
    ...o,
  };
}
function schaden(gefahr: Gefahr, betrag = 800_000, o: Partial<Schadenfall> = {}): Schadenfall {
  return {
    id: 'S1',
    gefahr,
    objektId: 'O1',
    betragCent: cents(betrag),
    monat: T,
    status: 'ENTSTANDEN',
    meldefristMonat: monthIndex(2027, 3),
    ...o,
  };
}

describe('Deckungsprüfung (02 §2.12)', () => {
  it('Leistung = (Schaden − Selbstbehalt) × Quote bei voller Summe', () => {
    const d = pruefeDeckung(schaden('LEITUNGSWASSER'), [police('GEBAEUDE')], Z);
    expect(d).toMatchObject({ gedeckt: true, grund: 'GEDECKT', quoteBp: 10_000, selbstbehaltCent: 50_000 });
    expect(d.leistungCent).toBe(800_000 - 50_000);
    expect(d.policeId).toBe('P-O1-GEBAEUDE');
  });

  it('ohne Police oder bei nicht versicherter Gefahr, gekündigt oder versäumter Frist ist die Leistung 0 mit Grund', () => {
    expect(pruefeDeckung(schaden('LEITUNGSWASSER'), [], Z)).toMatchObject({
      gedeckt: false,
      grund: 'KEINE_POLICE',
      leistungCent: 0,
    });
    expect(pruefeDeckung(schaden('HAFTPFLICHT'), [police('GEBAEUDE')], Z).grund).toBe(
      'GEFAHR_NICHT_VERSICHERT',
    );
    expect(
      pruefeDeckung(
        schaden('LEITUNGSWASSER'),
        [police('GEBAEUDE', { gekuendigtZum: monthIndex(2026, 6) })],
        Z,
      ),
    ).toMatchObject({ grund: 'POLICE_GEKUENDIGT', leistungCent: 0 });
    expect(
      pruefeDeckung(schaden('LEITUNGSWASSER'), [police('GEBAEUDE')], { ...Z, monat: monthIndex(2027, 6) }),
    ).toMatchObject({ grund: 'FRIST_VERSAEUMT', leistungCent: 0 });
  });

  it('Wohngebäude deckt keinen Starkregen, Elementar schon', () => {
    const nur = pruefeDeckung(schaden('STARKREGEN'), [police('GEBAEUDE')], Z);
    expect(nur).toMatchObject({ gedeckt: false, grund: 'GEFAHR_NICHT_VERSICHERT', leistungCent: 0 });
    const mit = pruefeDeckung(
      schaden('STARKREGEN'),
      [police('GEBAEUDE'), police('ELEMENTAR', { selbstbehaltCent: cents(100_000) })],
      Z,
    );
    expect(mit.gedeckt).toBe(true);
    expect(mit.leistungCent).toBe(800_000 - 100_000);
  });

  it('Unterversicherung ergibt eine Quote unter 100 %', () => {
    expect(summenQuoteBp(NEUWERT / 2, NEUWERT)).toBe(5_000);
    expect(summenQuoteBp(NEUWERT * 2, NEUWERT)).toBe(10_000);
    const d = pruefeDeckung(
      schaden('LEITUNGSWASSER'),
      [police('GEBAEUDE', { summeCent: cents(NEUWERT / 2) })],
      Z,
    );
    expect(d).toMatchObject({ grund: 'UNTERVERSICHERT', quoteBp: 5_000 });
    expect(d.leistungCent).toBe(Math.round((750_000 * 5_000) / 10_000));
  });

  it('nicht gemeldeter Leerstand kürzt, gemeldeter nicht', () => {
    const leer = { ...Z, leerstandMonate: pw('insurance.obliegenheit.leerstand.monate') };
    const gekuerzt = pruefeDeckung(schaden('LEITUNGSWASSER'), [police('GEBAEUDE')], leer);
    expect(gekuerzt.grund).toBe('LEERSTAND_NICHT_GEMELDET');
    expect(gekuerzt.quoteBp).toBe(10_000 - pw('insurance.obliegenheit.leerstand.kuerzung'));
    expect(gekuerzt.leistungCent).toBeLessThan(750_000);
    expect(
      pruefeDeckung(schaden('LEITUNGSWASSER'), [police('GEBAEUDE')], { ...leer, leerstandGemeldet: true })
        .leistungCent,
    ).toBe(750_000);
  });

  it('kleiner Schaden bleibt unter dem Selbstbehalt', () => {
    expect(pruefeDeckung(schaden('LEITUNGSWASSER', 30_000), [police('GEBAEUDE')], Z)).toMatchObject({
      gedeckt: false,
      grund: 'UNTER_SELBSTBEHALT',
      leistungCent: 0,
      selbstbehaltCent: 30_000,
    });
  });

  it('Deckungsmatrix als Property: ohne passende Police Leistung 0, nie mehr als Schaden minus Selbstbehalt, Code immer gesetzt', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...GEFAHREN),
        fc.subarray([...POLICE_ARTEN]),
        fc.integer({ min: 1_000, max: 5_000_000 }),
        fc.integer({ min: 1_000, max: 10_000 }),
        fc.integer({ min: 0, max: 8 }),
        fc.boolean(),
        (gefahr, arten, betrag, summeBp, leerstand, gemeldet) => {
          const policen = arten.map((a) =>
            police(a, { summeCent: cents(Math.round((NEUWERT * summeBp) / 10_000)) }),
          );
          const d = pruefeDeckung(schaden(gefahr, betrag), policen, {
            ...Z,
            leerstandMonate: leerstand,
            leerstandGemeldet: gemeldet,
          });
          expect(d.grund).toBeTruthy();
          expect(Number.isInteger(d.leistungCent)).toBe(true);
          expect(d.leistungCent).toBeGreaterThanOrEqual(0);
          expect(d.quoteBp).toBeLessThanOrEqual(10_000);
          if (!arten.includes(POLICE_FUER_GEFAHR[gefahr])) {
            expect(d.leistungCent).toBe(0);
            expect(d.gedeckt).toBe(false);
          } else {
            const sb = policen.find((p) => p.art === POLICE_FUER_GEFAHR[gefahr])?.selbstbehaltCent ?? 0;
            expect(d.leistungCent).toBeLessThanOrEqual(Math.max(0, betrag - sb));
          }
          expect(d.gedeckt).toBe(d.leistungCent > 0);
        },
      ),
    );
  });

  it('der Rechenweg erklärt die Leistung', () => {
    const x = schaden('LEITUNGSWASSER');
    const d = pruefeDeckung(x, [police('GEBAEUDE')], Z);
    const k = deckungsErklaerung(x, d);
    expect(k['insurance.leistung']?.wert).toBe(d.leistungCent);
    expect(k['insurance.schaden.netto']?.wert).toBe(750_000);
  });
});

describe('Versicherungen im Spiel', () => {
  const WELT = weltMit();

  it('die Police der WEG entsteht beim ersten Monat im Bestand, Prämie steckt im Hausgeld', () => {
    const s = monate(startMitObjekt(WELT), WELT, 1);
    const policen = policenVonObjekt(s, 'O1');
    expect(policen).toHaveLength(1);
    expect(policen[0]).toMatchObject({ art: 'GEBAEUDE', ueberWeg: true, praemieJahrCent: 0 });
    expect(s.journal.some((b) => b.art === 'VERSICHERUNG_PRAEMIE')).toBe(false);
  });

  it('die Police der WEG entsteht auch, wenn vor der Übergabe schon eine eigene Police abgeschlossen ist', () => {
    let s = startMitObjekt(WELT);
    s = tue(s, WELT, { typ: 'policeAbschliessen', objektId: 'O1', art: 'ELEMENTAR', summeAnteilBp: 10_000 });
    s = monate(s, WELT, 1);
    expect(policenVonObjekt(s, 'O1').some((p) => p.art === 'GEBAEUDE' && p.ueberWeg)).toBe(true);
  });

  it('Prämie als Nr. 13 nur, solange die Police existiert; Mietausfall ohne Nummer', () => {
    let s = monate(startMitObjekt(WELT), WELT, 1);
    s = tue(s, WELT, { typ: 'policeAbschliessen', objektId: 'O1', art: 'ELEMENTAR', summeAnteilBp: 10_000 });
    s = tue(s, WELT, {
      typ: 'policeAbschliessen',
      objektId: 'O1',
      art: 'MIETAUSFALL_ZAHLUNG',
      summeAnteilBp: 10_000,
    });
    s = monate(s, WELT, 1);
    const praemien = s.journal.filter((b) => b.art === 'VERSICHERUNG_PRAEMIE' && b.monat === s.uhr.monat - 1);
    expect(praemien).toHaveLength(2);
    expect(praemien.filter((b) => b.betrkvNr === 13)).toHaveLength(1);
    expect(praemien.find((b) => b.betrkvNr === undefined)?.betragCent).toBe(
      -Math.round(pw('insurance.praemie.MIETAUSFALL_ZAHLUNG') / 12),
    );
    // Nach der Kündigung keine Prämie mehr.
    const id = policenVonObjekt(s, 'O1').find((p) => p.art === 'ELEMENTAR')?.id as string;
    s = tue(s, WELT, { typ: 'policeKuendigen', policeId: id });
    s = monate(s, WELT, 2);
    const nachher = s.journal.filter(
      (b) => b.art === 'VERSICHERUNG_PRAEMIE' && b.betrkvNr === 13 && b.monat >= s.uhr.monat - 1,
    );
    expect(nachher).toHaveLength(0);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Befehle prüfen: WEG-Police nicht kündbar, doppelte Police, Summe unter dem Minimum, unbekannter Schaden', () => {
    let s = monate(startMitObjekt(WELT), WELT, 1);
    const wegPolice = policenVonObjekt(s, 'O1')[0] as Police;
    const fehler = (daten: Parameters<typeof befehl>[1]) => validieren(s, befehl(s, daten), WELT)?.code;
    expect(fehler({ typ: 'policeKuendigen', policeId: wegPolice.id })).toBe('POLICE_WEG');
    // Die WEG hat die Gebäudepolice schon.
    expect(
      fehler({ typ: 'policeAbschliessen', objektId: 'O1', art: 'GEBAEUDE', summeAnteilBp: 10_000 }),
    ).toBe('POLICE_EXISTIERT');
    s = tue(s, WELT, {
      typ: 'policeAbschliessen',
      objektId: 'O1',
      art: 'HAFTPFLICHT',
      summeAnteilBp: 10_000,
    });
    expect(
      fehler({ typ: 'policeAbschliessen', objektId: 'O1', art: 'HAFTPFLICHT', summeAnteilBp: 10_000 }),
    ).toBe('POLICE_EXISTIERT');
    expect(fehler({ typ: 'policeAbschliessen', objektId: 'O1', art: 'ELEMENTAR', summeAnteilBp: 100 })).toBe(
      'BETRAG_UNGUELTIG',
    );
    expect(
      fehler({ typ: 'policeAbschliessen', objektId: 'O1', art: 'RECHTSSCHUTZ', summeAnteilBp: 10_000 }),
    ).toBe('POLICE_ART_UNGUELTIG');
    expect(fehler({ typ: 'schadenMelden', schadenId: 'X' })).toBe('SCHADEN_UNBEKANNT');
    expect(fehler({ typ: 'leerstandMelden', objektId: 'O1' })).toBeUndefined();
    expect(() => tue(s, WELT, { typ: 'schadenMelden', schadenId: 'X' })).toThrow(BefehlFehler);
  });

  /** Spielt, bis ein Schaden vorliegt (der Ausfall alter Bauteile oder ein Wurf). */
  function bisSchaden(maxMonate = 400): Spielstand {
    let s = startMitObjekt(WELT);
    for (let i = 0; i < maxMonate; i++) {
      s = monate(s, WELT, 1);
      if (Object.keys(s.versicherung.schaeden).length > 0) return s;
    }
    throw new Error('kein Schaden in 400 Monaten');
  }

  it('Schäden sind deterministisch; die Reparatur ist gebucht; Melden, Deckung und Regulierung laufen über das Hauptbuch', () => {
    const a = bisSchaden();
    const b = bisSchaden();
    expect(a.versicherung.schaeden).toEqual(b.versicherung.schaeden);
    const x = schaedenVonObjekt(a, 'O1')[0] as Schadenfall;
    expect(x.status).toBe('ENTSTANDEN');
    expect(a.journal.some((j) => j.art === 'INSTANDHALTUNG' && j.betragCent === -x.betragCent)).toBe(true);
    const vorschau = deckungsVorschau(a, x, a.uhr.monat);
    const vorher = JSON.stringify(a);
    deckungsVorschau(a, x, a.uhr.monat);
    expect(JSON.stringify(a)).toBe(vorher);
    const s = tue(a, WELT, { typ: 'schadenMelden', schadenId: x.id });
    const gemeldet = s.versicherung.schaeden[x.id] as Schadenfall;
    expect(gemeldet.deckung).toEqual(vorschau);
    if (vorschau.leistungCent > 0) {
      expect(gemeldet.status).toBe('GEMELDET');
      const bis = gemeldet.regulierungMonat as number;
      let t = s;
      while (t.uhr.monat <= bis) t = monate(t, WELT, 1);
      const leistung = t.journal.filter((j) => j.art === 'VERSICHERUNG_LEISTUNG');
      expect(leistung).toHaveLength(1);
      expect(leistung[0]?.betragCent).toBe(vorschau.leistungCent);
      expect(t.versicherung.schaeden[x.id]?.status).toBe('REGULIERT');
      // Aufschlag auf die Police nach einem gedeckten Schaden.
      const p = policenVonObjekt(t, 'O1').find((y) => y.id === vorschau.policeId);
      expect(p?.aufschlagBp).toBe(pw('insurance.aufschlag.schaden'));
    } else {
      expect(gemeldet.status).toBe('REGULIERT');
      expect(s.journal.some((j) => j.art === 'VERSICHERUNG_LEISTUNG')).toBe(false);
    }
  });

  it('selbst tragen kostet keinen Aufschlag und schließt den Fall', () => {
    const a = bisSchaden();
    const x = schaedenVonObjekt(a, 'O1')[0] as Schadenfall;
    const s = tue(a, WELT, { typ: 'schadenSelbstTragen', schadenId: x.id });
    expect(s.versicherung.schaeden[x.id]?.status).toBe('SELBST_GETRAGEN');
    expect(Object.values(s.versicherung.policen).every((p) => p.aufschlagBp === undefined)).toBe(true);
    expect(() => tue(s, WELT, { typ: 'schadenMelden', schadenId: x.id })).toThrow(BefehlFehler);
  });

  it('gehäufte Leitungswasserschäden: der Versicherer kündigt die Gebäudepolice (E-38)', () => {
    const s0 = monate(startMitObjekt(WELT), WELT, 1);
    const m = s0.uhr.monat;
    const fake = (n: number): Schadenfall =>
      schaden('LEITUNGSWASSER', 100_000, {
        id: `S-${n}`,
        monat: bp(m - n) as unknown as Schadenfall['monat'],
      });
    const s = {
      ...s0,
      versicherung: {
        ...s0.versicherung,
        schaeden: { S1: fake(1), S2: fake(2), S3: fake(3) },
      },
    } as Spielstand;
    const nach = monate(s, WELT, 1);
    const p = policenVonObjekt(nach, 'O1').find((y) => y.art === 'GEBAEUDE');
    expect(p?.vomVersichererGekuendigt).toBe(true);
    expect(p?.gekuendigtZum).toBeGreaterThan(nach.uhr.monat);
    // Danach ist ein Leitungswasserschaden nach Ablauf der Police nicht mehr gedeckt.
    const spaeter = pruefeDeckung(
      schaden('LEITUNGSWASSER', 800_000, {
        monat: ((p?.gekuendigtZum as number) + 1) as Schadenfall['monat'],
      }),
      [p as Police],
      Z,
    );
    expect(spaeter.grund).toBe('POLICE_GEKUENDIGT');
  });
});
