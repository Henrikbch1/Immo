import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bp, cents, eur } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import {
  eigennutzungAusnahme,
  gewerblicherHandelHinweis,
  innerhalbFrist,
  spekGewinn,
  spekSteuerDiesesVerkaufs,
  spekSteuerJahr,
  spekSteuerpflichtig,
  steuerfreiAb,
} from './spekulation.ts';
import { est } from './tarif.ts';

const A = (zve: number, satz = 4_200) => ({
  zveUebrigCent: cents(eur(zve)),
  variante: 'A_GRENZSTEUERSATZ' as const,
  grenzsteuersatzBp: bp(satz),
});

const BASIS = {
  anschaffungMonat: monthIndex(2022, 3),
  verkaufMonat: monthIndex(2025, 6),
  erloesCent: cents(eur(300_000)),
  anschaffungskostenCent: cents(eur(250_000)),
  herstellungCent: cents(0),
  afaAbgezogenCent: cents(eur(10_000)),
  veraeusserungskostenCent: cents(eur(12_000)),
  eigengenutzt: false,
};

describe('§ 23 EStG: Spekulationsfrist (02 §2.13, Z16)', () => {
  it('Golden: Gewinn aus Erlös, Veräußerungskosten und um die AfA geminderten Anschaffungskosten', () => {
    const g = spekGewinn(BASIS);
    expect(g.gewinnCent).toBe(eur(300_000 - 12_000 - (250_000 - 10_000)));
    expect(g.steuerbar).toBe(true);
    expect(g.erklaerung.wert).toBe(g.gewinnCent);
    // Variante A, 42 %, übriges Einkommen 0: 48.000 € × 0,42 = 20.160 €.
    expect(spekSteuerJahr(g.gewinnCent, A(0))).toBe(eur(20_160));
  });

  it('Frist plus ein Monat: im zehnten Jahrestagsmonat noch steuerbar, im Monat danach steuerfrei', () => {
    const a = monthIndex(2020, 3);
    expect(steuerfreiAb(a)).toBe(monthIndex(2030, 4));
    expect(innerhalbFrist(a, monthIndex(2030, 3))).toBe(true);
    expect(innerhalbFrist(a, monthIndex(2030, 4))).toBe(false);
    expect(pw('tax.spek.jahre')).toBe(10);
    const frei = spekGewinn({ ...BASIS, anschaffungMonat: a, verkaufMonat: monthIndex(2030, 4) });
    expect(frei.steuerbar).toBe(false);
    expect(frei.grund).toBe('FRIST');
    expect(frei.steuerfreiAb).toBe(monthIndex(2030, 4));
  });

  it('Eigennutzungsausnahme: auch innerhalb der Frist steuerfrei', () => {
    const g = spekGewinn({ ...BASIS, eigengenutzt: true });
    expect(g.steuerbar).toBe(false);
    expect(g.grund).toBe('EIGENNUTZUNG');
  });

  it('Freigrenze alles oder nichts: 999,99 € steuerfrei, 1.000 € ganz steuerpflichtig', () => {
    expect(spekSteuerpflichtig(99_999)).toBe(0);
    expect(spekSteuerpflichtig(100_000)).toBe(100_000);
    expect(spekSteuerJahr(99_999, A(0))).toBe(0);
    expect(spekSteuerJahr(100_000, A(0))).toBe(eur(420));
  });

  it('Verlust: keine Steuer, kein Verlustvortrag', () => {
    expect(spekSteuerJahr(-eur(5_000), A(0))).toBe(0);
  });

  it('Teilverkäufe im selben Jahr umgehen nichts: Σ Steuer je Verkauf = Steuer auf den Gesamtgewinn (Property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -2_000_00, max: 80_000_00 }), { minLength: 1, maxLength: 5 }),
        fc.integer({ min: 0, max: 120_000 }),
        fc.integer({ min: 3_000, max: 4_500 }),
        (gewinne, zve, satz) => {
          const e = A(zve, satz);
          let vorher = 0;
          let summe = 0;
          for (const g of gewinne) {
            summe += spekSteuerDiesesVerkaufs(vorher, g, e).steuerCent;
            vorher += g;
          }
          expect(summe).toBe(spekSteuerJahr(vorher, e));
        },
      ),
      { numRuns: 300 },
    );
  });

  it('Teilverkauf unter und über der Freigrenze: zwei Verkäufe zu 600 € ergeben die Steuer auf 1.200 €', () => {
    const e = A(0);
    const erst = spekSteuerDiesesVerkaufs(0, 60_000, e);
    expect(erst.steuerCent).toBe(0);
    expect(erst.freigrenzeAngewandt).toBe(true);
    const zweit = spekSteuerDiesesVerkaufs(60_000, 60_000, e);
    expect(zweit.steuerCent).toBe(spekSteuerJahr(120_000, e));
    expect(zweit.freigrenzeAngewandt).toBe(false);
  });

  it('gewerblicher Grundstückshandel: Hinweis ab drei Verkäufen in fünf Jahren (Spielregel)', () => {
    const j = (jahr: number) => monthIndex(jahr, 6);
    expect(gewerblicherHandelHinweis([j(2024)], j(2025))).toBe(false);
    expect(gewerblicherHandelHinweis([j(2024), j(2023)], j(2025))).toBe(true);
    expect(gewerblicherHandelHinweis([j(2015), j(2016)], j(2025))).toBe(false);
  });

  it('Splitting (§ 32a Abs. 5 EStG, Vault [[Ehegattensplitting]]): Grundfreibetrag verdoppelt, 2 × ESt(zvE ÷ 2) (Property)', () => {
    const split = (zve: number) => est(cents(zve), 'DE-2026', 'TARIF', undefined, true).steuerCent;
    expect(split(eur(24_696))).toBe(0);
    expect(split(eur(24_800))).toBeGreaterThan(0);
    // Golden: 2 × Steuer auf 25.000 Euro
    expect(split(eur(50_000))).toBe(2 * est(cents(eur(25_000)), 'DE-2026', 'TARIF').steuerCent);
    // ungerades zvE: die Hälfte wird auf volle Euro abgerundet
    expect(split(eur(50_001))).toBe(split(eur(50_000)));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400_000 }), (zve) => {
        const einzeln = est(cents(eur(zve)), 'DE-2026', 'TARIF').steuerCent;
        expect(split(eur(zve))).toBeLessThanOrEqual(einzeln);
        expect(split(eur(zve)) % 200).toBe(0);
      }),
      { numRuns: 200 },
    );
  });

  it('Splitting wirkt auf die Steuer des Verkaufs nur im Tarif; Variante A bleibt beim Grenzsteuersatz', () => {
    const tarif = {
      zveUebrigCent: cents(eur(60_000)),
      variante: 'TARIF' as const,
      grenzsteuersatzBp: bp(4_200),
    };
    expect(spekSteuerJahr(eur(40_000), { ...tarif, splitting: true })).toBeLessThan(
      spekSteuerJahr(eur(40_000), tarif),
    );
    expect(spekSteuerJahr(eur(40_000), { ...A(60_000), splitting: true })).toBe(
      spekSteuerJahr(eur(40_000), A(60_000)),
    );
  });

  it('Parameter tax.spek.*: Freigrenze und Eigennutzung belegt, Hinweisschwelle Spielregel', () => {
    expect(pw('tax.spek.freigrenzeCent')).toBe(100_000);
    expect(pw('tax.spek.eigennutzung.vorjahre')).toBe(2);
  });
});

describe('Eigennutzungsausnahme (§ 23 Abs. 1 Satz 1 Nr. 1 Satz 3 EStG, Vault [[Spekulationsfrist]])', () => {
  const kauf = monthIndex(2026, 3);
  it('durchgehend selbst bewohnt von der Übergabe bis zur Veräußerung: steuerfrei', () => {
    expect(eigennutzungAusnahme([{ ab: kauf }], kauf, monthIndex(2028, 5))).toBe('DURCHGEHEND');
  });
  it('Veräußerungsjahr und zwei Vorjahre, das erste nur teilweise: steuerfrei ohne drei volle Jahre', () => {
    // Einzug Dezember 2027, Verkauf Januar 2029: Dezember 2027, ganz 2028, Januar 2029
    const z = [{ ab: monthIndex(2027, 12) }];
    expect(eigennutzungAusnahme(z, kauf, monthIndex(2029, 1))).toBe('DREI_JAHRE');
    // Einzug Januar 2028, Verkauf Dezember 2029: das zweite Vorjahr fehlt
    expect(eigennutzungAusnahme([{ ab: monthIndex(2028, 1) }], kauf, monthIndex(2029, 12))).toBeNull();
  });
  it('Auszug vor dem Verkauf oder eine Lücke: keine Ausnahme; anschließende Zeiträume zählen als einer', () => {
    expect(
      eigennutzungAusnahme([{ ab: kauf, bis: monthIndex(2028, 3) }], kauf, monthIndex(2028, 5)),
    ).toBeNull();
    const luecke = [{ ab: kauf, bis: monthIndex(2027, 6) }, { ab: monthIndex(2027, 8) }];
    expect(eigennutzungAusnahme(luecke, kauf, monthIndex(2028, 5))).toBeNull();
    const anschluss = [{ ab: kauf, bis: monthIndex(2027, 6) }, { ab: monthIndex(2027, 7) }];
    expect(eigennutzungAusnahme(anschluss, kauf, monthIndex(2028, 5))).toBe('DURCHGEHEND');
  });
  it('vermietet (keine Zeiträume) oder Einzug nach der Veräußerung: keine Ausnahme', () => {
    expect(eigennutzungAusnahme([], kauf, monthIndex(2028, 5))).toBeNull();
    expect(eigennutzungAusnahme([{ ab: monthIndex(2028, 6) }], kauf, monthIndex(2028, 5))).toBeNull();
  });
});
