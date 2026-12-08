import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { portfolioTraegt } from './portfolio.ts';
import { profilMitte } from './profile.ts';
import { pflichtUnterlagen, pruefe } from './pruefe.ts';
import type { Bank } from './typen.ts';

const MONAT = 322 as MonthIndex;
const MARKT = { bauzins10Bp: bp(430) };
const bank: Bank = { id: 'B1', typ: 'REGIONAL', profil: 'A', werte: profilMitte('A') };

type Obj = NonNullable<AntragEingabe['bestand']>[number];
/** Bestandsobjekt: Marktwert 100.000 €, Restschuld nach Beleihung, Miete 600 €, Rate 300 €. */
const objekt = (beleihungBp: number, nkm = 600, rate = 300): Obj => ({
  nkmIstMonatCent: eur(nkm),
  kalteBkMonatCent: eur(60),
  kapitaldienstMonatCent: eur(rate),
  nuKostenMonatCent: eur(40),
  restschuldCent: cents(Math.round((eur(100_000) * beleihungBp) / 10_000)),
  marktwertCent: eur(100_000),
});

function antrag(netto: number, bestand: Obj[], darlehen = 70_000): AntragEingabe {
  const e: AntragEingabe = {
    objekt: {
      kaufpreisCent: eur(100_000),
      marktwertCent: eur(100_000),
      bundesland: 'HB',
      nkmIstMonatCent: eur(600),
      kalteBkMonatCent: eur(80),
      mietvertragVorhanden: true,
      maklerSatzBp: null,
    },
    darlehenWunschCent: eur(darlehen),
    zinsbindungJahre: 10,
    anfTilgungBp: bp(200),
    ekEinsatzCent: eur(100_000 - darlehen + 8_000),
    person: {
      nettoMonatCent: eur(netto),
      beschaeftigung: 'UNBEFRISTET',
      personen: 1,
      wohnkostenMonatCent: eur(800),
      lebenshaltungIstMonatCent: eur(1_000),
      ratenMonatCent: cents(0),
      dispoRahmenCent: cents(0),
      kartenRahmenCent: cents(0),
      schufaNegativ: false,
    },
    liquideCent: eur(80_000),
    bestand,
    unterlagen: [],
  };
  return { ...e, unterlagen: pflichtUnterlagen(e) };
}

const codes = (e: ReturnType<typeof pruefe>['entscheidung']) =>
  'gruende' in e ? e.gruende.map((g) => g.code) : [];

describe('PS7 Portfoliobetrachtung (Z15)', () => {
  it('greift nicht ohne Bestand: Unterdeckung bleibt eine Absage ohne Portfoliogründe', () => {
    const r = pruefe(antrag(1_000, []), bank, MARKT, MONAT);
    expect(r.entscheidung.typ).not.toBe('ZUSAGE');
    expect(codes(r.entscheidung)).toContain('HAUSHALT_UNTERDECKUNG_STRESS');
    expect(codes(r.entscheidung).some((c) => c.startsWith('PORTFOLIO'))).toBe(false);
    expect(r.schritte.find((s) => s.id === 'PS7')?.ok).toBe(true);
  });

  it('greift nicht ohne Unterdeckung (hohes Netto, Bestand vorhanden)', () => {
    const r = pruefe(antrag(9_000, [objekt(5_000)]), bank, MARKT, MONAT);
    expect(r.entscheidung.typ).toBe('ZUSAGE');
    expect(codes(r.entscheidung)).not.toContain('PORTFOLIO_TRAEGT');
  });

  it('trägt bei Unterdeckung, wenn alle Objekte unter 80 %, Gesamtbeleihung und Cashflow stimmen', () => {
    const a = antrag(1_000, [objekt(5_000), objekt(6_000)]);
    const r = pruefe(a, bank, MARKT, MONAT);
    expect(r.rechnung.ueberschuss.wert).toBeLessThan(0);
    expect(r.entscheidung.typ).toBe('ZUSAGE');
    const g =
      r.entscheidung.typ === 'ZUSAGE'
        ? r.entscheidung.gruende.find((x) => x.code === 'PORTFOLIO_TRAEGT')
        : undefined;
    expect(g?.zahlen.hoechsteBeleihungBp).toBe(6_000);
    expect(g?.zahlen.schwelleBp).toBe(8_000);
  });

  it('ein Objekt über der Schwelle: Absage mit Code und Zahlen (INV-10)', () => {
    const a = antrag(1_000, [objekt(5_000), objekt(8_500)]);
    const r = pruefe(a, bank, MARKT, MONAT);
    expect(r.entscheidung.typ).toBe('ABSAGE');
    const c = codes(r.entscheidung);
    expect(c).toContain('HAUSHALT_UNTERDECKUNG_STRESS');
    expect(c).toContain('PORTFOLIO_BELEIHUNG_OBJEKT');
    const g =
      r.entscheidung.typ === 'ABSAGE'
        ? r.entscheidung.gruende.find((x) => x.code === 'PORTFOLIO_BELEIHUNG_OBJEKT')
        : undefined;
    expect(g?.zahlen.hoechsteBeleihungBp).toBe(8_500);
  });

  it('Gesamtbeleihung über 100 %: PS7 trägt nicht', () => {
    const e = portfolioTraegt(antrag(1_000, [objekt(7_900), objekt(7_900)], 100_000), bank, {
      sollzinsBp: bp(400),
      anrechenbareMieteMonatCent: eur(360),
      marktwertCent: eur(20_000),
    });
    expect(e.kriterien.objekteUnterSchwelle).toBe(true);
    expect(e.kriterien.gesamtBeleihungOk).toBe(false);
    expect(e.gruende.map((g) => g.code)).toContain('PORTFOLIO_GESAMTBELEIHUNG');
  });

  it('negativer Portfolio-Cashflow zum Vertragszins: PS7 trägt nicht', () => {
    const e = portfolioTraegt(antrag(1_000, [objekt(5_000, 300, 500)]), bank, {
      sollzinsBp: bp(400),
      anrechenbareMieteMonatCent: eur(300),
      marktwertCent: eur(100_000),
    });
    expect(e.kriterien.cashflowOk).toBe(false);
    expect(e.gruende.map((g) => g.code)).toEqual(['PORTFOLIO_CASHFLOW']);
  });

  it('ersetzt PS3 bis PS6 nie (INV-14): fehlender Puffer bleibt harter Mangel', () => {
    const a = { ...antrag(1_000, [objekt(5_000)]), liquideCent: eur(100_000 - 70_000 + 8_000 + 2_000) };
    const r = pruefe(a, bank, MARKT, MONAT);
    expect(codes(r.entscheidung)).toContain('KEIN_LIQUIDITAETSPUFFER');
    expect(r.entscheidung.typ).not.toBe('ZUSAGE');
  });

  it('ohne Restschuld oder Marktwert im Bestand kann PS7 nicht tragen', () => {
    const o: Obj = { ...objekt(5_000) };
    delete o.restschuldCent;
    const r = pruefe(antrag(1_000, [o]), bank, MARKT, MONAT);
    expect(r.entscheidung.typ).toBe('ABSAGE');
  });
});

describe('INV-11: eine Kaufserie endet, Schulden über dem Rahmen nur mit PS7', () => {
  /** Kauf nach Kauf: jedes Objekt kommt mit seiner Restschuld und Miete in den Bestand. */
  function serie(
    netto: number,
    miete: number,
    darlehen: number,
  ): { kaeufe: number; ueberRahmenOhnePs7: number; maxSchuldenCent: number } {
    const bestand: Obj[] = [];
    let kaeufe = 0;
    let ohnePs7 = 0;
    let maxSchulden = 0;
    for (let i = 0; i < 200; i++) {
      const a = antrag(netto, bestand, darlehen);
      a.objekt.nkmIstMonatCent = eur(miete);
      const r = pruefe(a, bank, MARKT, MONAT);
      const e = r.entscheidung;
      if (e.typ !== 'ZUSAGE') break;
      const schulden = bestand.reduce((s, o) => s + (o.restschuldCent ?? 0), 0);
      const ps7 = e.gruende.some((g) => g.code === 'PORTFOLIO_TRAEGT');
      if (!ps7 && schulden + darlehen > schulden + r.rechnung.haushaltsMax.wert) ohnePs7++;
      bestand.push({
        nkmIstMonatCent: eur(miete),
        kalteBkMonatCent: eur(60),
        kapitaldienstMonatCent: e.rateCent,
        nuKostenMonatCent: eur(40),
        restschuldCent: cents(darlehen),
        marktwertCent: eur(100_000),
      });
      kaeufe++;
      maxSchulden = Math.max(maxSchulden, schulden + darlehen);
    }
    return { kaeufe, ueberRahmenOhnePs7: ohnePs7, maxSchuldenCent: maxSchulden };
  }

  // Objekte, die den Haushalt belasten (Rendite unter der Bank-Mindestrendite, hoher Fremdkapitalanteil). Ein Bestand, der sich
  // selbst trägt, darf wachsen: dort wächst auch der Rahmen, und jeder Kauf bleibt innerhalb des Rahmens.
  it('Property: die Serie endet endlich, jeder Kauf über dem Rahmen trägt PS7', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 800, max: 2_000 }),
        fc.integer({ min: 250, max: 330 }),
        fc.integer({ min: 85_000, max: 95_000 }),
        (netto, miete, darlehen) => {
          const r = serie(netto, miete, darlehen);
          expect(r.kaeufe).toBeLessThan(200);
          expect(r.ueberRahmenOhnePs7).toBe(0);
          expect(r.maxSchuldenCent).toBeLessThanOrEqual(netto * 12 * 25 * 100);
        },
      ),
      { numRuns: 60 },
    );
  });
});
