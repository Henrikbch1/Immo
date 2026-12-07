import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bp, cents, eur } from '../kern/geld.ts';
import { est, steuerwirkung, tarifSteuerEuro } from './tarif.ts';

const J = 'DE-2026' as const;
const A = 'A_GRENZSTEUERSATZ' as const;

/** Unabhängige Gleitkomma-Referenz des Tarifs (Gesetzestext, Euro), nur für den Vergleich im Test. */
function referenzEuro(x: number): number {
  if (x <= 12_348) return 0;
  if (x <= 17_799) {
    const y = (x - 12_348) / 10_000;
    return Math.floor((914.51 * y + 1_400) * y);
  }
  if (x <= 69_878) {
    const z = (x - 17_799) / 10_000;
    return Math.floor((173.1 * z + 2_397) * z + 1_034.87);
  }
  if (x <= 277_825) return Math.floor(0.42 * x - 11_135.63);
  return Math.floor(0.45 * x - 19_470.38);
}

describe('Golden Steuerstufe T11 (Recherche 10 §1.9)', () => {
  // Miete 6.000, Kosten 1.500, Zins 2.000, AfA 2.000: Ergebnis 500 Euro; Steuer 42 % = 210 Euro.
  it('Variante A: 500 Euro Ergebnis bei 42 Prozent ergeben 210 Euro Steuer, CF nach Steuern 290 Euro', () => {
    const w = steuerwirkung(cents(0), eur(500), J, A, bp(4_200));
    expect(w.wirkungCent).toBe(eur(210));
    const cfVorSteuern = eur(6_000 - 1_500 - 2_000 - 2_000);
    expect(cfVorSteuern - w.wirkungCent).toBe(eur(290));
    expect(w.erklaerung.wert).toBe(eur(210));
    expect(w.erklaerung.vereinfachungen).toContain('VEREINFACHUNG_OHNE_SOLI');
    expect(w.erklaerung.vereinfachungen).toContain('VEREINFACHUNG_OHNE_BRUTTO_NETTO');
  });

  it('Variante A: Steuer und Einkommen werden auf volle Euro abgerundet', () => {
    expect(est(cents(50_099), J, A, bp(4_200)).steuerCent).toBe(eur(210));
    expect(est(cents(50_000), J, A, bp(4_200)).erklaerung.wert).toBe(eur(210));
    // 33,33 Euro zvE: 33 Euro × 30 % = 9,90 Euro, abgerundet auf 9 Euro.
    expect(est(cents(3_333), J, A, bp(3_000)).steuerCent).toBe(eur(9));
  });
});

describe('Verlust und Erstattung', () => {
  it('ein Verlust mindert die Steuer auf das übrige Einkommen (Variante A)', () => {
    const w = steuerwirkung(eur(40_000), eur(-1_840), J, A, bp(4_200));
    expect(w.wirkungCent).toBeLessThan(0);
    expect(w.verlustUeberschuss).toBe(false);
    expect(w.wirkungCent).toBe(
      est(eur(38_160), J, A, bp(4_200)).steuerCent - est(eur(40_000), J, A, bp(4_200)).steuerCent,
    );
  });

  it('die Erstattung ist höchstens die Steuer auf das übrige Einkommen', () => {
    const w = steuerwirkung(eur(1_000), eur(-5_000), J, A, bp(4_200));
    expect(w.wirkungCent).toBe(-est(eur(1_000), J, A, bp(4_200)).steuerCent);
    expect(w.verlustUeberschuss).toBe(true);
    const t = steuerwirkung(eur(30_000), eur(-50_000), J, 'TARIF');
    expect(t.steuerMitErgebnisCent).toBe(0);
    expect(t.wirkungCent).toBe(-t.steuerOhneErgebnisCent);
  });

  it('ohne übriges Einkommen gibt es keine Erstattung', () => {
    expect(steuerwirkung(cents(0), eur(-3_000), J, A, bp(4_200)).wirkungCent).toBe(0);
    expect(steuerwirkung(cents(0), eur(-3_000), J, 'TARIF').wirkungCent).toBe(0);
  });

  it('der Hinweis auf fehlenden Verlustvortrag steht in der Erklärung', () => {
    expect(steuerwirkung(eur(10_000), eur(-1), J, A).erklaerung.vereinfachungen).toContain(
      'VEREINFACHUNG_OHNE_VERLUSTVORTRAG',
    );
  });
});

describe('Tarif § 32a EStG 2026', () => {
  it('Eckwerte: Grundfreibetrag, Zonengrenzen und Spitzensatz', () => {
    expect(est(eur(12_348), J, 'TARIF').steuerCent).toBe(0);
    expect(est(eur(12_348), J, 'TARIF').zone).toBe(1);
    expect(est(eur(12_349), J, 'TARIF').zone).toBe(2);
    expect(est(eur(17_799), J, 'TARIF').zone).toBe(2);
    expect(est(eur(17_800), J, 'TARIF').zone).toBe(3);
    expect(est(eur(69_878), J, 'TARIF').zone).toBe(3);
    expect(est(eur(69_879), J, 'TARIF').zone).toBe(4);
    expect(est(eur(277_825), J, 'TARIF').zone).toBe(4);
    expect(est(eur(277_826), J, 'TARIF').zone).toBe(5);
  });

  it('Kontrollpunkte gegen die Gleitkomma-Referenz', () => {
    for (const x of [
      12_349, 15_000, 17_799, 17_800, 30_000, 50_000, 69_878, 69_879, 100_000, 277_825, 277_826, 500_000,
    ]) {
      expect(est(eur(x), J, 'TARIF').steuerCent).toBe(eur(referenzEuro(x)));
    }
  });

  it('Property: gleich der Referenz bis auf einen Euro (Gleitkomma-Rand) im ganzen Bereich', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (x) => {
        const mein = tarifSteuerEuro(x, {
          gfbEuro: 12_348,
          zone3Euro: 17_800,
          zone4Euro: 69_879,
          zone5Euro: 277_826,
          z2k1: 91_451,
          z2k2: 140_000,
          z3k1: 17_310,
          z3k2: 239_700,
          z3c: 103_487,
          z4satz: 4_200,
          z4c: 1_113_563,
          z5satz: 4_500,
          z5c: 1_947_038,
        }).steuerEuro;
        expect(Math.abs(mein - referenzEuro(x))).toBeLessThanOrEqual(1);
      }),
    );
  });

  it('Property: stetig und nicht fallend, jeder weitere Euro kostet höchstens einen Euro Steuer', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400_000 }), (x) => {
        const a = est(eur(x), J, 'TARIF').steuerCent;
        const b = est(eur(x + 1), J, 'TARIF').steuerCent;
        expect(b - a).toBeGreaterThanOrEqual(0);
        expect(b - a).toBeLessThanOrEqual(eur(1));
      }),
    );
  });

  it('an jeder Zonengrenze springt die Steuer um höchstens einen Euro', () => {
    for (const g of [12_348, 17_799, 69_878, 277_825]) {
      const d = est(eur(g + 1), J, 'TARIF').steuerCent - est(eur(g), J, 'TARIF').steuerCent;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(eur(1));
    }
  });

  it('Steuerwirkung nach Tarif: Ergebnis 500 Euro bei 40.000 Euro übrigem Einkommen', () => {
    const w = steuerwirkung(eur(40_000), eur(500), J, 'TARIF');
    expect(w.wirkungCent).toBe(eur(referenzEuro(40_500) - referenzEuro(40_000)));
    expect(w.erklaerung.wert).toBe(w.wirkungCent);
  });

  it('negatives Einkommen zählt als 0 und die Steuer ist immer ein Vielfaches von 100 Cent', () => {
    expect(est(eur(-5_000), J, 'TARIF').steuerCent).toBe(0);
    fc.assert(
      fc.property(
        fc.integer({ min: -100, max: 100_000_000 }),
        fc.integer({ min: 3_000, max: 4_500 }),
        (c, g) => {
          expect(est(cents(c), J, 'TARIF').steuerCent % 100).toBe(0);
          expect(est(cents(c), J, A, bp(g)).steuerCent % 100).toBe(0);
        },
      ),
    );
  });

  it('unbekannter Jahrgang wird abgelehnt', () => {
    expect(() => est(eur(1), 'DE-2099' as never, 'TARIF')).toThrow(RangeError);
  });
});
