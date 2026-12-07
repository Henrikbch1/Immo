import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import {
  archetypKgx10,
  co2Aufteilung,
  co2Erklaerung,
  co2PreisCentJeT,
  co2Stufe,
  emissionGramm,
  kgJeM2x10,
  mieterAnteilBp,
} from './co2.ts';
import { heizkostenAnteil, kuerze } from './heizkosten.ts';

describe('CO₂-Stufenmodell (Golden aus 12 §2.5)', () => {
  it('500 m², 45.000 kWh Gas: 18,1 kg, Stufe 3, Vermieteranteil 99,50 € bei 55 €/t', () => {
    const gramm = emissionGramm('GAS', 45_000);
    expect(gramm).toBe(9_045_000);
    expect(kgJeM2x10(gramm, 50_000)).toBe(181);
    const e = co2Aufteilung({ gramm, flaecheM2x100: 50_000, zeitraumMonate: 12, preisCentJeT: 5_500 });
    expect(e.stufe).toBe(3);
    expect(e.kostenCent).toBe(49_748);
    expect(e.vermieterBp).toBe(2_000);
    expect(e.vermieterCent).toBe(9_950);
    expect(e.mieterCent).toBe(39_798);
  });

  it('Stufengrenzen genau auf der Schwelle: 11,9 kg Stufe 1, 12,0 kg Stufe 2 … 52,0 kg Stufe 10', () => {
    expect(co2Stufe(119)).toBe(1);
    expect(co2Stufe(120)).toBe(2);
    expect(co2Stufe(169)).toBe(2);
    expect(co2Stufe(170)).toBe(3);
    expect(co2Stufe(519)).toBe(9);
    expect(co2Stufe(520)).toBe(10);
    expect(co2Stufe(1_000)).toBe(10);
  });

  it('Anteile je Stufe: Mieter 100 % bis 5 %, Vermieter 0 % bis 95 %', () => {
    expect(mieterAnteilBp(1)).toBe(10_000);
    expect(mieterAnteilBp(10)).toBe(500);
    for (let s = 1; s <= 10; s++) expect(mieterAnteilBp(s)).toBeGreaterThan(0);
  });

  it('Schwellen anteilig bei kürzerem Zeitraum: sechs Monate mit 9 kg je m² entsprechen 18 kg im Jahr', () => {
    const gramm = 900_000; // 9 kg je m² bei 100 m² in sechs Monaten
    expect(kgJeM2x10(gramm, 10_000, 6)).toBe(180);
    expect(co2Stufe(kgJeM2x10(gramm, 10_000, 6))).toBe(3);
  });

  it('Heizöl mit 2,68 kg je Liter', () => {
    expect(emissionGramm('OEL', 1_000)).toBe(2_680_000);
  });

  it('Denkmal halbiert den Vermieteranteil, Etagenheizung nur auf Antrag, § 5a erst ab dem Stichtag', () => {
    const basis = { gramm: 9_045_000, flaecheM2x100: 50_000, zeitraumMonate: 12, preisCentJeT: 5_500 };
    expect(co2Aufteilung({ ...basis, sonderfall: 'DENKMAL' })).toMatchObject({
      vermieterBp: 1_000,
      regel: 'DENKMAL',
    });
    expect(co2Aufteilung({ ...basis, sonderfall: 'ETAGENHEIZUNG' }).erstattungAufAntrag).toBe(true);
    const vor = co2Aufteilung({ ...basis, gmodgAnlage: true, periodeEnde: monthIndex(2027, 12) });
    expect(vor.regel).toBe('STUFE');
    const nach = co2Aufteilung({ ...basis, gmodgAnlage: true, periodeEnde: monthIndex(2028, 12) });
    expect(nach).toMatchObject({ regel: 'PARAGRAF_5A', vermieterBp: 5_000 });
  });

  it('Preis je Jahr aus Parametern, Archetyp nach Baujahr', () => {
    expect(co2PreisCentJeT(2026).centJeT).toBe(pw('opex.co2.preis.2026'));
    expect(co2PreisCentJeT(2027).parameter).toBe('opex.co2.preis.2027');
    // frühe Startjahre nutzen die belegten Preise, spätere Jahre den letzten Wert
    expect(co2PreisCentJeT(2023).centJeT).toBe(3_000);
    expect(co2PreisCentJeT(2024).centJeT).toBe(4_500);
    expect(co2PreisCentJeT(2025).centJeT).toBe(5_500);
    expect(co2PreisCentJeT(2020).parameter).toBe('opex.co2.preis.2023');
    expect(co2PreisCentJeT(2035).parameter).toBe('opex.co2.preis.2027');
    expect(co2Stufe(archetypKgx10(1955).kgx10)).toBe(10);
    expect(co2Stufe(archetypKgx10(1985).kgx10)).toBe(6);
    expect(co2Stufe(archetypKgx10(2010).kgx10)).toBe(3);
    expect(co2Stufe(archetypKgx10(2020).kgx10)).toBe(1);
  });

  it('Erklärung: Wert gleich Vermieteranteil, Stufe als Parameter', () => {
    const e = co2Aufteilung({
      gramm: 9_045_000,
      flaecheM2x100: 50_000,
      zeitraumMonate: 12,
      preisCentJeT: 5_500,
    });
    const k = co2Erklaerung(e, 'opex.co2.stufen.3');
    expect(k.wert).toBe(e.vermieterCent);
    expect(k.parameter).toContain('opex.co2.stufen.3');
  });

  it('Eigenschaft: Mieter plus Vermieter ergibt immer die Kosten, Stufe nie fallend in der Emission', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5_000_000 }),
        fc.integer({ min: 2_000, max: 100_000 }),
        fc.integer({ min: 1_000, max: 20_000 }),
        (gramm, flaeche, preis) => {
          const e = co2Aufteilung({ gramm, flaecheM2x100: flaeche, zeitraumMonate: 12, preisCentJeT: preis });
          expect(e.mieterCent + e.vermieterCent).toBe(e.kostenCent);
          expect(
            co2Aufteilung({
              gramm: gramm * 2,
              flaecheM2x100: flaeche,
              zeitraumMonate: 12,
              preisCentJeT: preis,
            }).stufe,
          ).toBeGreaterThanOrEqual(e.stufe);
        },
      ),
    );
  });
});

describe('Heizkosten (HeizkostenV)', () => {
  it('Anteil = (gesamt − CO₂-Vermieteranteil) × (v · Verbrauch + (1 − v) · Fläche)', () => {
    const r = heizkostenAnteil({
      gesamtCent: cents(1_000_000),
      co2VermieterCent: cents(100_000),
      verbrauchAnteilBp: 2_000,
      flaechenAnteilBp: 1_000,
      vBp: 7_000,
    });
    // 900.000 × (0,7 × 0,2 + 0,3 × 0,1) = 900.000 × 0,17 = 153.000
    expect(r).toEqual({ umzulegendCent: 900_000, anteilCent: 153_000 });
  });

  it('100/0 und 0/100 sind unzulässig', () => {
    const v = { gesamtCent: cents(1), co2VermieterCent: cents(0), verbrauchAnteilBp: 1, flaechenAnteilBp: 1 };
    expect(() => heizkostenAnteil({ ...v, vBp: 10_000 })).toThrow(RangeError);
    expect(() => heizkostenAnteil({ ...v, vBp: 0 })).toThrow(RangeError);
  });

  it('Kürzungen: 15 Prozent, 3 Prozent, kumulierbar bis höchstens alles', () => {
    expect(kuerze(cents(100_000), 1_500)).toEqual({ kuerzungCent: 15_000, restCent: 85_000 });
    expect(kuerze(cents(100_000), 1_800).restCent).toBe(82_000);
    expect(kuerze(cents(100_000), 20_000).restCent).toBe(0);
  });
});
