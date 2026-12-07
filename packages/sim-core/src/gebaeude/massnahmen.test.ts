import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type BefehlDaten, validieren } from '../befehle/befehle.ts';
import { cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import { altere, bauteilVon } from './bauteile.ts';
import { abschlagCent, erzeugeProjektAngebote, projektFortschritt, wertzuwachsCent } from './massnahmen.ts';
import { mangelMinderungBp } from './select.ts';
import type { Bauprojekt, Bauteil, Gebaeude } from './typen.ts';
import {
  berechneUmlage,
  kappungGesamtCent,
  pflichtverletzungVermutet,
  type UmlageEingabe,
  umlageErklaerung,
} from './umlage559.ts';

const T = monthIndex(2027, 1);
/** 65 m² Wohnfläche, Kaltmiete 700 EUR (10,77 EUR je m², also normale Kappung). */
const BASIS: UmlageEingabe = {
  verfahren: 'REGULAER',
  kostenCent: cents(1_500_000),
  foerderungCent: cents(0),
  erhaltungsanteilBp: 0,
  flaecheM2x100: 6_500,
  kaltmieteCent: cents(70_000),
  monat: T,
  bisherige: [],
};

describe('Modernisierungsumlage § 559 (Golden, 12 §4.4)', () => {
  it('Regelverfahren: 15.000 EUR mal 8 % durch 12 ergibt 100 EUR im Monat', () => {
    const r = berechneUmlage(BASIS);
    expect(r).toMatchObject({ zulaessig: true, erhoehungCent: 10_000, gekappt: false, satzBp: 800 });
    expect(r.anrechenbarCent).toBe(1_500_000);
  });

  it('Kappung 3 EUR je m² in sechs Jahren: 65 m² ergeben höchstens 195 EUR im Monat', () => {
    const r = berechneUmlage({ ...BASIS, kostenCent: cents(4_000_000) });
    expect(r.ungekapptCent).toBe(26_667);
    expect(r).toMatchObject({ erhoehungCent: 19_500, gekappt: true, kappungGesamtCent: 19_500 });
  });

  it('niedrigere Kappung 2 EUR je m² bei einer Miete unter 7 EUR je m²', () => {
    const niedrig = { ...BASIS, kostenCent: cents(4_000_000), kaltmieteCent: cents(40_000) };
    expect(kappungGesamtCent(niedrig)).toBe(13_000);
    expect(berechneUmlage(niedrig).erhoehungCent).toBe(13_000);
    // Genau an der Schwelle (7 EUR je m² = 455 EUR) gilt noch die normale Kappung.
    expect(kappungGesamtCent({ ...niedrig, kaltmieteCent: cents(45_500) })).toBe(19_500);
  });

  it('Förderabzug und Erhaltungsanteil verringern die anrechenbaren Kosten', () => {
    expect(berechneUmlage({ ...BASIS, foerderungCent: cents(450_000) }).erhoehungCent).toBe(7_000);
    const mit = berechneUmlage({ ...BASIS, erhaltungsanteilBp: 4_000 });
    expect(mit.anrechenbarCent).toBe(900_000);
    expect(mit.erhoehungCent).toBe(6_000);
  });

  it('frühere Umlagen zehren den Spielraum der Kappung auf; nach sechs Jahren zählen sie nicht mehr', () => {
    const frueh = { ab: plusMonate(T, -12), betragCent: cents(15_000), verfahren: 'REGULAER' as const };
    const r = berechneUmlage({ ...BASIS, kostenCent: cents(4_000_000), bisherige: [frueh] });
    expect(r.spielraumCent).toBe(4_500);
    expect(r.erhoehungCent).toBe(4_500);
    const alt = { ...frueh, ab: plusMonate(T, -72) };
    expect(berechneUmlage({ ...BASIS, bisherige: [alt] }).erhoehungCent).toBe(10_000);
    const voll = { ...frueh, betragCent: cents(19_500) };
    expect(berechneUmlage({ ...BASIS, bisherige: [voll] })).toMatchObject({
      zulaessig: false,
      grund: 'KAPPUNG_AUSGESCHOEPFT',
    });
  });

  it('Staffelmiete schließt die Umlage aus', () => {
    expect(berechneUmlage({ ...BASIS, staffel: true })).toMatchObject({
      zulaessig: false,
      grund: 'STAFFEL_VEREINBART',
    });
  });

  it('Indexmiete: frei gewählte Modernisierung ist nicht umlegbar (§ 557b Abs. 2 Satz 2 BGB)', () => {
    expect(berechneUmlage({ ...BASIS, index: true })).toMatchObject({
      zulaessig: false,
      grund: 'INDEX_VEREINBART',
    });
  });

  it('§ 559e: 10 % nach Förderabzug, Kappung 0,50 EUR je m²; ohne Förderung nicht möglich', () => {
    const e: UmlageEingabe = { ...BASIS, verfahren: 'HEIZUNG_559E', foerderungCent: cents(450_000) };
    const r = berechneUmlage(e);
    expect(r.ungekapptCent).toBe(8_750);
    expect(r).toMatchObject({ erhoehungCent: 3_250, gekappt: true, kappungGesamtCent: 3_250 });
    expect(berechneUmlage({ ...e, foerderungCent: cents(0) }).grund).toBe('KEINE_FOERDERUNG');
  });

  it('§ 559c: pauschaler Abzug, Kostengrenze und fünf Jahre Sperre danach', () => {
    const e: UmlageEingabe = { ...BASIS, verfahren: 'VEREINFACHT', kostenCent: cents(800_000) };
    const r = berechneUmlage(e);
    expect(r.anrechenbarCent).toBe(560_000);
    expect(r.erhoehungCent).toBe(3_733);
    expect(berechneUmlage({ ...e, kostenCent: cents(1_000_001) }).grund).toBe('KOSTEN_UEBER_GRENZE');
    const erledigt = { ab: T, betragCent: cents(3_733), verfahren: 'VEREINFACHT' as const };
    const sperre = berechneUmlage({ ...BASIS, monat: plusMonate(T, 59), bisherige: [erledigt] });
    expect(sperre.grund).toBe('SPERRE_559C');
    expect(berechneUmlage({ ...BASIS, monat: plusMonate(T, 60), bisherige: [erledigt] }).zulaessig).toBe(
      true,
    );
  });

  it('§ 559d: Pflichtverletzung wird vermutet, wenn der Bau mehr als zwölf Monate nach dem angekündigten Beginn startet', () => {
    const angekuendigt = T;
    const beginn = plusMonate(T, 3);
    expect(pflichtverletzungVermutet(angekuendigt, plusMonate(beginn, 12), plusMonate(T, 20))).toBe(false);
    expect(pflichtverletzungVermutet(angekuendigt, plusMonate(beginn, 13), plusMonate(T, 20))).toBe(true);
    // Ohne Baubeginn zählt der laufende Monat.
    expect(pflichtverletzungVermutet(angekuendigt, undefined, plusMonate(beginn, 13))).toBe(true);
  });

  it('Rechenweg erklärt anrechenbare Kosten, Jahr, Monat und Spielraum (explain)', () => {
    const e = { ...BASIS, foerderungCent: cents(300_000), erhaltungsanteilBp: 2_000 };
    const k = umlageErklaerung(e, berechneUmlage(e));
    expect(k['building.umlage.anrechenbar']?.wert).toBe(960_000);
    expect(k['building.umlage.jahr']?.wert).toBe(76_800);
    expect(k['building.umlage.monatUngekappt']?.wert).toBe(6_400);
    expect(k['building.umlage.spielraum']?.wert).toBe(19_500);
  });

  it('Property: die Erhöhung liegt nie über dem Spielraum der Kappung und nie über der ungekappten Umlage', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1_000, max: 8_000_000 }),
        fc.integer({ min: 0, max: 2_000_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 3_000, max: 20_000 }),
        fc.integer({ min: 10_000, max: 200_000 }),
        (kosten, foerderung, erhaltung, flaeche, miete) => {
          const r = berechneUmlage({
            ...BASIS,
            kostenCent: cents(kosten),
            foerderungCent: cents(Math.min(foerderung, kosten)),
            erhaltungsanteilBp: erhaltung,
            flaecheM2x100: flaeche,
            kaltmieteCent: cents(miete),
          });
          expect(r.erhoehungCent).toBeGreaterThanOrEqual(0);
          if (r.zulaessig) {
            expect(r.erhoehungCent).toBeLessThanOrEqual(r.spielraumCent);
            expect(r.erhoehungCent).toBeLessThanOrEqual(r.ungekapptCent);
          } else expect(r.erhoehungCent).toBe(0);
        },
      ),
    );
  });
});

const WELT = weltMit();

const befehlFuer = (s: Spielstand, daten: BefehlDaten) =>
  ({ ...daten, id: `${s.uhr.monat}-${s.uhr.befehlNr}`, monat: s.uhr.monat }) as Parameters<
    typeof validieren
  >[1];

/** Läuft Monate, bis das Projekt den Status erreicht (höchstens `max`). */
function bis(s: Spielstand, status: Bauprojekt['status'], max = 24): Spielstand {
  let x = s;
  for (let i = 0; i < max && x.projekte['PRJ-O1-1']?.status !== status; i++) x = monate(x, WELT, 1);
  return x;
}

function mitGebaeude(): Spielstand {
  return monate(startMitObjekt(WELT), WELT, 2);
}

/** Setzt das Einbaujahr eines Bauteils: ein altes Bauteil wäre fast ganz Instandhaltung und ließe nichts zum Umlegen übrig. */
function mitEinbau(s: Spielstand, typ: Bauteil['typ'], einbauJahr: number): Spielstand {
  const g = s.gebaeude.O1 as Gebaeude;
  const neu = {
    ...g,
    bauteile: g.bauteile.map((b) => (b.typ === typ ? altere({ ...b, einbauJahr }, s.uhr.monat) : b)),
  };
  return { ...s, gebaeude: { ...s.gebaeude, O1: neu } };
}

describe('Projekte (02 §2.11)', () => {
  it('Angebote: drei Qualitätsstufen, deterministisch, Mehrkosten bleiben bis zur Abnahme verdeckt', () => {
    const s = mitGebaeude();
    const g = s.gebaeude.O1 as Gebaeude;
    const b = bauteilVon(g, 'BAD');
    const a1 = erzeugeProjektAngebote(g, b, 'INSTANDSETZUNG', strom(SEED, 'BUILDING', 'x'));
    const a2 = erzeugeProjektAngebote(g, b, 'INSTANDSETZUNG', strom(SEED, 'BUILDING', 'x'));
    expect(a1).toEqual(a2);
    expect(a1.map((a) => a.qualitaet)).toEqual([1, 2, 3]);
    expect(a1[0]?.zusatzRisikoBp).toBeGreaterThan(a1[2]?.zusatzRisikoBp ?? 0);
    const modern = erzeugeProjektAngebote(g, b, 'MODERNISIERUNG', strom(SEED, 'BUILDING', 'x'));
    expect(modern[1]?.kostenCent).toBeGreaterThan(a1[1]?.kostenCent ?? 0);
  });

  it('Gemeinschaftseigentum kannst du nicht selbst planen; doppelte Projekte sind gesperrt', () => {
    let s = mitGebaeude();
    const daten = {
      typ: 'massnahmePlanen',
      objektId: 'O1',
      bauteil: 'DACH',
      umfang: 'INSTANDSETZUNG',
    } as const;
    const fehler = validieren(s, befehlFuer(s, daten), WELT);
    expect(fehler).toMatchObject({ code: 'BAUTEIL_GEMEINSCHAFT' });
    const bad = { ...daten, bauteil: 'BAD' } as const;
    s = tue(s, WELT, bad);
    expect(s.projekte['PRJ-O1-1']?.status).toBe('GEPLANT');
    expect(validieren(s, befehlFuer(s, bad), WELT)).toMatchObject({
      code: 'PROJEKT_EXISTIERT',
    });
  });

  it('Ablauf einer Modernisierung der Heizung: Ankündigung, Bau mit Minderung, Abnahme, Umlage', () => {
    let s = mitEinbau(mitGebaeude(), 'HEIZUNG', 2012);
    const start = s.uhr.monat;
    s = tue(s, WELT, {
      typ: 'massnahmePlanen',
      objektId: 'O1',
      bauteil: 'HEIZUNG',
      umfang: 'MODERNISIERUNG',
    });
    s = tue(s, WELT, { typ: 'angeboteEinholen', projektId: 'PRJ-O1-1' });
    expect((s.projekte['PRJ-O1-1'] as Bauprojekt).angebote).toHaveLength(3);
    const vorher = s.konten.giroCent;
    s = tue(s, WELT, { typ: 'beauftragen', projektId: 'PRJ-O1-1', angebotNr: 2 });
    let p = s.projekte['PRJ-O1-1'] as Bauprojekt;
    expect(p).toMatchObject({ status: 'ANGEKUENDIGT', angekuendigtMonat: start });
    expect(p.foerderungCent).toBe(Math.round((p.kostenCent * pw('building.foerderung.HEIZUNG')) / 10_000));
    expect(s.konten.giroCent).toBe(vorher);

    // Ankündigung drei Monate; der Bau beginnt im Monat start + 3 (A04 des Monatsübergangs).
    s = monate(s, WELT, 3);
    expect((s.projekte['PRJ-O1-1'] as Bauprojekt).status).toBe('ANGEKUENDIGT');
    s = bis(s, 'BAU', 3);
    p = s.projekte['PRJ-O1-1'] as Bauprojekt;
    expect(p.status).toBe('BAU');
    expect(p.baubeginn).toBe(plusMonate(start, 3));
    expect(mangelMinderungBp(s, 'O1')).toBe(pw('building.bau.minderung.INNEN'));
    expect(projektFortschritt(p, s.uhr.monat).restMonate).toBeGreaterThan(0);

    s = bis(s, 'ABGENOMMEN', p.dauerMonate + 2);
    p = s.projekte['PRJ-O1-1'] as Bauprojekt;
    expect(p.status).toBe('ABGENOMMEN');
    expect(mangelMinderungBp(s, 'O1')).toBe(0);
    const bezahlt = s.journal.filter((b) => b.art === 'MODERNISIERUNG').reduce((a, b) => a + b.betragCent, 0);
    expect(bezahlt).toBe(-(p.kostenCent + p.mehrkostenCent));
    const zuschuss = s.journal
      .filter((b) => b.art === 'FOERDERZUSCHUSS')
      .reduce((a, b) => a + b.betragCent, 0);
    expect(zuschuss).toBe(p.foerderungCent);
    const g = s.gebaeude.O1 as Gebaeude;
    expect(bauteilVon(g, 'HEIZUNG').einbauJahr).toBe(jahrVon(p.abnahmeMonat as MonthIndex));
    expect(g.heizung.traeger).toBe('WP');

    // Umlage: einseitige Erklärung, wirksam im übernächsten Monat, zählt nicht für die Sperrfrist nach § 558.
    const mv0 = s.mietvertraege.MV1 as Mietvertrag;
    s = tue(s, WELT, { typ: 'umlageErklaeren', projektId: 'PRJ-O1-1', verfahren: 'REGULAER' });
    const erkl = (s.projekte['PRJ-O1-1'] as Bauprojekt).umlage;
    expect(erkl?.erhoehungCent).toBeGreaterThan(0);
    s = monate(s, WELT, 4);
    const mv1 = s.mietvertraege.MV1 as Mietvertrag;
    expect(mv1.kaltmieteCent).toBe(mv0.kaltmieteCent + (erkl?.erhoehungCent ?? 0));
    expect(mv1.umlagen559).toHaveLength(1);
    expect(mv1.letzteErhoehung).toBe(mv0.letzteErhoehung);
    expect(mv1.vormerkung).toBeUndefined();
  });

  it('Staffelmiete und Doppelerklärung sperren die Umlage; der Weg § 559 in der Prüfung folgt dem Projekt', () => {
    let s = mitGebaeude();
    // Ein junges Bad: ein altes Bauteil wäre fast ganz Instandhaltung und ließe nichts zum Umlegen übrig.
    const g = s.gebaeude.O1 as Gebaeude;
    const jung = {
      ...g,
      bauteile: g.bauteile.map((b) =>
        b.typ === 'BAD' ? altere({ ...b, einbauJahr: 2016 }, s.uhr.monat) : b,
      ),
    };
    s = { ...s, gebaeude: { ...s.gebaeude, O1: jung } };
    s = tue(s, WELT, { typ: 'massnahmePlanen', objektId: 'O1', bauteil: 'BAD', umfang: 'MODERNISIERUNG' });
    s = tue(s, WELT, { typ: 'angeboteEinholen', projektId: 'PRJ-O1-1' });
    s = tue(s, WELT, { typ: 'beauftragen', projektId: 'PRJ-O1-1', angebotNr: 3 });
    s = bis(s, 'ABGENOMMEN');
    const p = s.projekte['PRJ-O1-1'] as Bauprojekt;
    expect(p.status).toBe('ABGENOMMEN');
    const staffel = {
      ...s,
      mietvertraege: {
        ...s.mietvertraege,
        MV1: { ...(s.mietvertraege.MV1 as Mietvertrag), art: 'STAFFEL' as const },
      },
    };
    const daten = { typ: 'umlageErklaeren', projektId: 'PRJ-O1-1', verfahren: 'REGULAER' } as const;
    expect(validieren(staffel, befehlFuer(staffel, daten), WELT)).toMatchObject({
      code: 'UMLAGE_UNZULAESSIG',
      params: { grund: 'STAFFEL_VEREINBART' },
    });
    const index = {
      ...s,
      mietvertraege: {
        ...s.mietvertraege,
        MV1: { ...(s.mietvertraege.MV1 as Mietvertrag), art: 'INDEX' as const },
      },
    };
    expect(validieren(index, befehlFuer(index, daten), WELT)).toMatchObject({
      code: 'UMLAGE_UNZULAESSIG',
      params: { grund: 'INDEX_VEREINBART' },
    });
    const erklaert = tue(s, WELT, daten);
    expect(validieren(erklaert, befehlFuer(erklaert, daten), WELT)).toMatchObject({
      code: 'UMLAGE_UNZULAESSIG',
    });
    // Die erklärte Umlage lässt sich nicht durch eine Erhöhung nach § 558 im selben Monat ersetzen.
    const mv = erklaert.mietvertraege.MV1 as Mietvertrag;
    const erhoehung = {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      grundlage: 'VERGLEICHSMIETE_558',
      betragCent: mv.kaltmieteCent + 1_000,
    } as const;
    expect(validieren(erklaert, befehlFuer(erklaert, erhoehung), WELT)).toMatchObject({
      code: 'ERHOEHUNG_UNZULAESSIG',
      params: { grund: 'BEREITS_VERSANDT' },
    });
  });

  it('Notreparatur der ausgefallenen Heizung: Kosten gebucht, Ausfall behoben, Lebensdauer kürzer', () => {
    let s = mitGebaeude();
    const g = s.gebaeude.O1 as Gebaeude;
    const heizung = bauteilVon(g, 'HEIZUNG');
    const ausgefallen = {
      ...g,
      bauteile: g.bauteile.map((b) => (b.typ === 'HEIZUNG' ? { ...b, ausgefallenSeit: s.uhr.monat } : b)),
    };
    s = { ...s, gebaeude: { ...s.gebaeude, O1: ausgefallen } };
    expect(mangelMinderungBp(s, 'O1')).toBe(pw('building.minderung.HEIZUNG'));
    const vorher = s.konten.giroCent;
    s = tue(s, WELT, { typ: 'bauteilNotreparatur', objektId: 'O1', bauteil: 'HEIZUNG' });
    const neu = bauteilVon(s.gebaeude.O1 as Gebaeude, 'HEIZUNG');
    expect(neu.ausgefallenSeit).toBeUndefined();
    expect(neu.notreparaturen).toBe(1);
    expect(s.konten.giroCent).toBeLessThan(vorher);
    expect(heizung.notreparaturen).toBeUndefined();
    expect(mangelMinderungBp(s, 'O1')).toBe(0);
  });

  it('Abschläge verteilen die Angebotssumme ohne Einbehalt gleichmäßig', () => {
    const a = abschlagCent({ kostenCent: cents(1_000_000), dauerMonate: 3 });
    expect(a).toBe(300_000);
  });

  it('INV-20: der Wertzuwachs liegt nie über Kosten mal Obergrenze und fehlt vor der Abnahme', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5_000_000 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.constantFrom('MODERNISIERUNG', 'INSTANDSETZUNG'),
        (kosten, mehr, umfang) => {
          const p = {
            umfang,
            status: 'ABGENOMMEN',
            kostenCent: cents(kosten),
            mehrkostenCent: cents(mehr),
          } as const;
          const w = wertzuwachsCent(p);
          expect(w).toBeLessThanOrEqual(((kosten + mehr) * pw('building.wert.faktor.max')) / 10_000);
          expect(w).toBeLessThanOrEqual(kosten + mehr);
          expect(wertzuwachsCent({ ...p, status: 'BAU' })).toBe(0);
        },
      ),
    );
  });
});
