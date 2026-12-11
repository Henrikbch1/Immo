import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bp, cents, eur } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { type AfaBasis, afa, afaErklaerung, afaKumuliertVor, afaMonate, afaSatzBp } from './afa.ts';
import { aufteilen, aufteilungHinweis, bodenanteilGueltig } from './aufteilung.ts';

function basis(
  gebaeudeEuro: number,
  start = monthIndex(2026, 1),
  satz = 200,
  tranchen: AfaBasis['tranchen'] = [],
): AfaBasis {
  return {
    gebaeudeAkCent: eur(gebaeudeEuro),
    bodenAkCent: eur(0),
    satzBp: bp(satz),
    methode: 'LINEAR',
    start,
    quelleAufteilung: 'REFERENZ',
    tranchen,
  };
}

describe('AfA-Satz nach Fertigstellungsjahr (Grenzjahre beidseitig)', () => {
  it.each([
    [1800, 250],
    [1924, 250],
    [1925, 200],
    [1926, 200],
    [2022, 200],
    [2023, 300],
    [2030, 300],
  ])('Baujahr %i: %i bp', (jahr, erwartet) => {
    expect(afaSatzBp(jahr)).toBe(erwartet);
  });
});

describe('Zeitanteil monatsgenau ab Nutzen-Lasten-Wechsel', () => {
  it('Wechsel im März: zehn Monate im Erwerbsjahr (Wechselmonat zählt), danach zwölf', () => {
    const start = monthIndex(2026, 3);
    expect(afaMonate(start, 2025)).toBe(0);
    expect(afaMonate(start, 2026)).toBe(10);
    expect(afaMonate(start, 2027)).toBe(12);
  });

  it('Wechsel im Januar ergibt ein volles Jahr, im Dezember einen Monat', () => {
    expect(afaMonate(monthIndex(2026, 1), 2026)).toBe(12);
    expect(afaMonate(monthIndex(2026, 12), 2026)).toBe(1);
  });

  it('200.000 Euro Gebäude, 2 Prozent, Wechsel im März: 3.333,33 im ersten Jahr, 4.000 danach', () => {
    const b = basis(200_000, monthIndex(2026, 3));
    expect(afa(b, 2026)).toBe(cents(333_333));
    expect(afa(b, 2027)).toBe(eur(4_000));
    expect(afa(b, 2025)).toBe(0);
  });

  it('Golden Steuerstufe: AfA 2.000 Euro aus 100.000 Euro Gebäude bei 2 Prozent', () => {
    expect(afa(basis(100_000), 2026)).toBe(eur(2_000));
  });
});

describe('INV-25: Σ AfA höchstens Bemessungsgrundlage, Boden nie abschreibbar', () => {
  it('nach 50 Jahren ist das Gebäude abgeschrieben, danach gibt es nichts mehr', () => {
    const b = basis(200_000, monthIndex(2026, 1));
    let summe = 0;
    for (let j = 2026; j < 2090; j++) summe += afa(b, j);
    expect(summe).toBe(eur(200_000));
    expect(afa(b, 2076)).toBe(0);
  });

  it('Property: nie mehr als die Bemessungsgrundlage inklusive Herstellungskosten, nie negativ', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1_000, max: 2_000_000 }),
        fc.constantFrom(200, 250, 300),
        fc.integer({ min: 1, max: 12 }),
        fc.array(
          fc.record({ m: fc.integer({ min: 0, max: 40 }), e: fc.integer({ min: 100, max: 80_000 }) }),
          { maxLength: 4 },
        ),
        (gebEuro, satz, monat, tr) => {
          const start = monthIndex(2026, monat);
          const tranchen = tr.map((t) => ({ monat: (start + t.m) as typeof start, betragCent: eur(t.e) }));
          const b = basis(gebEuro, start, satz, tranchen);
          let summe = 0;
          for (let j = 2026; j < 2026 + 90; j++) {
            const a = afa(b, j);
            expect(a).toBeGreaterThanOrEqual(0);
            summe += a;
          }
          const gesamt = b.gebaeudeAkCent + tranchen.reduce((x, t) => x + t.betragCent, 0);
          expect(summe).toBeLessThanOrEqual(gesamt);
          // Nach so langer Zeit ist alles abgeschrieben.
          expect(summe).toBe(gesamt);
          expect(afaKumuliertVor(b, 2026 + 90)).toBe(summe);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('Herstellungskosten schreiben mit demselben Satz ab ihrem Buchungsmonat ab', () => {
    const t = [{ monat: monthIndex(2027, 7), betragCent: eur(36_000) }];
    const b = basis(100_000, monthIndex(2026, 1), 200, t);
    expect(afa(b, 2026)).toBe(eur(2_000));
    // 36.000 × 2 % × 6/12 = 360
    expect(afa(b, 2027)).toBe(eur(2_000 + 360));
    expect(afa(b, 2028)).toBe(eur(2_000 + 720));
  });

  it('Verkaufsjahr: jede Komponente bis zum Vollzug, eine Tranche desselben Jahres nur einmal anteilig (Review Z16)', () => {
    const t = [{ monat: monthIndex(2028, 6), betragCent: eur(36_000) }];
    const b = { ...basis(100_000, monthIndex(2026, 1), 200, t), ende: monthIndex(2028, 9) };
    // Gebäude 2.000 × 9/12 = 1.500; Tranche 36.000 × 2 % × 4/12 (Juni bis September) = 240
    expect(afa(b, 2028)).toBe(eur(1_500 + 240));
    expect(afa(b, 2029)).toBe(0);
  });
});

describe('Kaufpreisaufteilung', () => {
  it('Referenz 20 Prozent Boden: Kaufpreis plus Nebenkosten werden aufgeteilt, die Teile ergeben die Summe', () => {
    const a = aufteilen(eur(200_000), eur(15_000), bp(2_000), 'REFERENZ');
    expect(a.akGesamtCent).toBe(eur(215_000));
    expect(a.gebaeudeAkCent).toBe(eur(172_000));
    expect(a.bodenAkCent).toBe(eur(43_000));
    expect(a.gebaeudeAkCent + a.bodenAkCent).toBe(a.akGesamtCent);
  });

  it('Property: Gebäude plus Boden ergeben immer die Anschaffungskosten, der Boden fließt nie in die AfA', () => {
    fc.assert(
      fc.property(
        // Untergrenze 1.000 €: bei 1 Cent rundet der Bodenanteil auf 0 und das Gebäude wäre nicht kleiner (Flake, Z13).
        fc.integer({ min: 1_000_00, max: 5_000_000_00 }),
        fc.integer({ min: 0, max: 400_000_00 }),
        fc.integer({ min: 500, max: 8_000 }),
        (kp, knk, boden) => {
          const a = aufteilen(cents(kp), cents(knk), bp(boden), 'VERTRAG');
          expect(a.gebaeudeAkCent + a.bodenAkCent).toBe(a.akGesamtCent);
          expect(a.gebaeudeAkCent).toBeLessThan(a.akGesamtCent);
          const b: AfaBasis = { ...basis(0), gebaeudeAkCent: a.gebaeudeAkCent, bodenAkCent: a.bodenAkCent };
          let summe = 0;
          for (let j = 2026; j < 2120; j++) summe += afa(b, j);
          expect(summe).toBeLessThanOrEqual(a.gebaeudeAkCent);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('stark abweichende Vertragsaufteilung wird nur markiert', () => {
    expect(aufteilungHinweis(bp(2_000))).toBe('OK');
    expect(aufteilungHinweis(bp(1_100))).toBe('OK');
    expect(aufteilungHinweis(bp(1_000))).toBe('GEBAEUDEANTEIL_HOCH');
    expect(aufteilungHinweis(bp(3_000))).toBe('GEBAEUDEANTEIL_NIEDRIG');
  });

  it('wählbarer Bereich', () => {
    expect(bodenanteilGueltig(499)).toBe(false);
    expect(bodenanteilGueltig(500)).toBe(true);
    expect(bodenanteilGueltig(8_000)).toBe(true);
    expect(bodenanteilGueltig(8_001)).toBe(false);
    expect(bodenanteilGueltig(2_000.5)).toBe(false);
  });
});

describe('Erklärung der AfA', () => {
  it('nennt Bemessungsgrundlage, Satz, Monate und Quelle der Aufteilung und rechnet nach', () => {
    const b = basis(172_000, monthIndex(2026, 3), 200);
    const e = afaErklaerung(b, 2026);
    expect(e.monate).toBe(10);
    expect(e.basisCent).toBe(eur(172_000));
    expect(e.kennzahl.wert).toBe(afa(b, 2026));
    expect(e.kennzahl.vereinfachungen).toContain('VEREINFACHUNG_AUFTEILUNG_REFERENZ');
    expect(e.kennzahl.vereinfachungen).toContain('VEREINFACHUNG_ZEITANTEIL');
    expect(afaErklaerung({ ...b, quelleAufteilung: 'VERTRAG' }, 2027).kennzahl.vereinfachungen).not.toContain(
      'VEREINFACHUNG_AUFTEILUNG_REFERENZ',
    );
  });
});
