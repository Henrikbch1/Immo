import fc from 'fast-check';
import { produce } from 'immer';
import { beforeAll, describe, expect, it } from 'vitest';
import { bp, cents, eur } from '../kern/geld.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, SEED, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { krisenVorschau, notlagePreis, notverkaufRezept, zuschlagBp } from './notverkauf.ts';
import type { VerkaufsAbschluss } from './typen.ts';

const welt = weltMit(MPB_GILT);
let start: Spielstand;
beforeAll(() => {
  start = standMitDarlehen(welt, 24);
});

function starte(s: Spielstand, art: 'NOTVERKAUF' | 'ZWANG'): Spielstand {
  const r = notverkaufRezept(s, welt, 'O1', art, s.uhr.monat, strom(SEED, 'SALE', 'test', art));
  if (!r) throw new Error('kein Rezept');
  return produce(s, r);
}

function bisVollzug(s: Spielstand, max = 14): Spielstand {
  let x = s;
  for (let i = 0; i < max && !x.verkauf.vollzogen.O1; i++) {
    x = monate(x, welt, 1);
    expect(pruefeInvarianten(x)).toEqual([]);
  }
  return x;
}

describe('Notverkauf und Zwangsversteigerung (02 §2.16, Z16)', () => {
  it('Notverkauf: fester Preis mit Abschlag, vollzogen nach der kürzeren Frist, Δ Liquidität = Netto', () => {
    const x = starte(start, 'NOTVERKAUF');
    expect(x.verkauf.vorgaenge.V1?.notlage).toBe('NOTVERKAUF');
    const m0 = x.uhr.monat;
    const nach = bisVollzug(x);
    const a = nach.verkauf.vollzogen.O1 as VerkaufsAbschluss;
    expect(a).toBeDefined();
    expect(a.monat - m0).toBeLessThanOrEqual(pw('sale.notverkauf.frist') + 1);
    expect(nach.objekte.O1).toBeUndefined();
    const summe = nach.journal
      .filter((b) => b.ursache?.typ === 'BEFEHL' && b.ursache.id === 'V1')
      .reduce((acc, b) => acc + b.betragCent, 0);
    expect(summe).toBe(a.wasserfall.nettoCent);
  });

  it('Zwangsversteigerung: Zuschlag in der Bandbreite, längere Frist, keine Maklerkosten, keine Entschädigung', () => {
    const x = starte(start, 'ZWANG');
    const nach = bisVollzug(x, 14);
    const a = nach.verkauf.vollzogen.O1 as VerkaufsAbschluss;
    expect(a.kanal).toBe('ZWANG');
    expect(a.wasserfall.maklerCent).toBe(0);
    expect(a.wasserfall.vfeCent).toBe(0);
    const zuschlagPreis = a.wasserfall.preisCent;
    expect(zuschlagPreis).toBeGreaterThan(0);
    expect(a.monat - x.uhr.monat).toBeGreaterThan(pw('sale.notverkauf.frist'));
  });

  it('Zuschlag liegt immer in der Spanne des Parameters (Property)', () => {
    fc.assert(
      fc.property(fc.string(), (k) => {
        const z = zuschlagBp(strom(SEED, 'SALE', k));
        expect(z).toBeGreaterThanOrEqual(pw('sale.zwang.zuschlag.min'));
        expect(z).toBeLessThanOrEqual(pw('sale.zwang.zuschlag.max'));
      }),
    );
  });

  it('Unterdeckung: die Restschuld bleibt bestehen und wird nie gelöscht, das Darlehen läuft weiter', () => {
    const hoch = standMitDarlehen(welt, 24, {
      restschuldCent: eur(900_000),
      ursprungCent: eur(900_000),
      rateCent: cents(300_000),
    });
    const x = starte(hoch, 'ZWANG');
    const nach = bisVollzug(x, 14);
    const a = nach.verkauf.vollzogen.O1 as VerkaufsAbschluss;
    expect(a).toBeDefined();
    const l = nach.darlehen.L1;
    expect(l?.status).toBe('AUSGEZAHLT');
    expect(l?.restschuldCent).toBeGreaterThan(0);
    expect(a.restschuldBleibtCent).toBeGreaterThan(0);
    expect(a.wasserfall.nettoCent).toBe(0);
    expect(nach.objekte.O1).toBeUndefined();
  });

  it('Freihandverkauf mit der Bank ist im Erwartungswert nie schlechter als die Versteigerung (Standardwerte)', () => {
    const v = krisenVorschau(start, welt, 'O1');
    expect(v).not.toBeNull();
    expect(v && v.freihand.ergebnis.wasserfall.nettoCent >= v.zwang.ergebnis.wasserfall.nettoCent).toBe(true);
    expect(v && v.freihand.dauerMonate < v.zwang.dauerMonate).toBe(true);
    expect(v && v.zwang.preisVonCent < v.zwang.preisBisCent).toBe(true);
  });

  it('Preise: Notverkauf = Wert minus Abschlag, Zwang = Wert mal Zuschlag', () => {
    const wert = 300_000_00;
    expect(notlagePreis(wert, 'NOTVERKAUF', 0).preisCent).toBe(
      Math.round((wert * (10_000 - pw('sale.notverkauf.abschlag'))) / 10_000),
    );
    expect(notlagePreis(wert, 'ZWANG', bp(7_000)).preisCent).toBe(210_000_00);
  });

  it('Vorschau beider Erlöse nebeneinander ist hash-neutral (INV-08)', () => {
    const h = pruefsumme(start);
    expect(krisenVorschau(start, welt, 'O1')).not.toBeNull();
    expect(pruefsumme(start)).toBe(h);
    expect(krisenVorschau(start, welt, 'O9')).toBeNull();
  });
});
