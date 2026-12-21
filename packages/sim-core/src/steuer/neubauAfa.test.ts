import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { werteHerleitungAus } from '../kalkulation/kennzahl.ts';
import { cents, eur } from '../kern/geld.ts';
import { type NeubauEingabe, neubauAfaPlan } from './neubauAfa.ts';

const BASIS: NeubauEingabe = {
  gebaeudeAkCent: eur(400_000),
  wohnflaecheM2: 80,
  startMonat: 1,
  jahre: 10,
  degressiv: true,
  sonderAfa: true,
  wechselLinear: false,
};

describe('Neubau-AfA (Golden, von Hand gerechnet)', () => {
  it('degressiv 5 % vom Restwert plus Sonder-AfA auf 4.000 Euro je m²', () => {
    const p = neubauAfaPlan(BASIS);
    expect(p.sonderBasisCent).toBe(eur(320_000));
    expect(p.jahre[0]).toMatchObject({
      afaCent: eur(20_000),
      sonderCent: eur(16_000),
      restwertCent: eur(364_000),
    });
    expect(p.jahre[1]).toMatchObject({
      afaCent: eur(18_200),
      sonderCent: eur(16_000),
      restwertCent: eur(329_800),
    });
    expect(p.jahre[4]?.sonderCent).toBe(0);
    expect(p.kennzahlen['neubau.summe.jahre4']).toBeDefined();
    expect(p.kennzahlen['neubau.summe.jahre10']).toBeDefined();
    expect(p.kennzahlen['neubau.mehrAlsLinear10']?.wert).toBeGreaterThan(0);
  });

  it('ohne Sonder-AfA: Jahr 2 sind 5 % von 380.000 Euro', () => {
    const p = neubauAfaPlan({ ...BASIS, sonderAfa: false });
    expect(p.jahre[1]?.afaCent).toBe(eur(19_000));
    expect(p.sonderBasisCent).toBe(0);
  });

  it('linear 3 %, nach der Sonder-AfA Restwert über die Restnutzungsdauer (§ 7a Abs. 9)', () => {
    const p = neubauAfaPlan({ ...BASIS, degressiv: false });
    expect(p.jahre[0]?.afaCent).toBe(eur(12_000));
    expect(p.jahre[3]?.restwertCent).toBe(eur(288_000));
    expect(p.jahre[4]).toMatchObject({ afaCent: eur(9_818.18), methode: 'RESTWERT_LINEAR' });
    const ohne = neubauAfaPlan({ ...BASIS, degressiv: false, sonderAfa: false });
    expect(ohne.jahre.every((j) => j.afaCent === eur(12_000))).toBe(true);
  });

  it('Baukosten über 5.200 Euro je m²: keine Sonder-AfA', () => {
    const p = neubauAfaPlan({ ...BASIS, gebaeudeAkCent: eur(420_000) });
    expect(p.ueberBaukostenGrenze).toBe(true);
    expect(p.sonderBasisCent).toBe(0);
    expect(p.jahre.every((j) => j.sonderCent === 0)).toBe(true);
  });

  it('erstes Jahr zeitanteilig ab dem Monat der Fertigstellung', () => {
    const p = neubauAfaPlan({ ...BASIS, startMonat: 7, sonderAfa: false });
    expect(p.jahre[0]?.afaCent).toBe(eur(10_000));
    expect(p.kennzahlen['neubau.afa.jahr1']?.wert).toBe(eur(10_000));
  });

  it('Wechsel zur linearen AfA, sobald sie höher ist', () => {
    const p = neubauAfaPlan({ ...BASIS, sonderAfa: false, wechselLinear: true, jahre: 40 });
    expect(p.wechselJahr).not.toBeNull();
    const w = p.wechselJahr ?? 0;
    const vor = p.jahre[w - 2];
    const nach = p.jahre[w - 1];
    expect(vor?.methode).toBe('DEGRESSIV');
    expect(nach?.methode).toBe('RESTWERT_LINEAR');
    expect(nach?.afaCent ?? 0).toBeGreaterThan(((vor?.restwertCent ?? 0) * 5) / 100);
  });
});

describe('Neubau-AfA (Property)', () => {
  it('Restwert nie negativ, Summe nie über den Kosten, Herleitungen stimmen', () => {
    fc.assert(
      fc.property(
        fc.record({
          gebaeudeAkCent: fc.integer({ min: 0, max: 200_000_000 }).map(cents),
          wohnflaecheM2: fc.integer({ min: 0, max: 400 }),
          startMonat: fc.integer({ min: 1, max: 12 }),
          jahre: fc.integer({ min: 1, max: 60 }),
          degressiv: fc.boolean(),
          sonderAfa: fc.boolean(),
          wechselLinear: fc.boolean(),
        }),
        (e) => {
          const p = neubauAfaPlan(e);
          let summe = 0;
          for (const j of p.jahre) {
            expect(j.restwertCent).toBeGreaterThanOrEqual(0);
            summe += j.afaCent + j.sonderCent;
          }
          expect(summe).toBeLessThanOrEqual(e.gebaeudeAkCent);
          for (const k of Object.values(p.kennzahlen))
            expect(werteHerleitungAus(k.rechenart, k.herleitung, k.einheit, k.rundung)).toBe(k.wert);
        },
      ),
    );
  });
});
