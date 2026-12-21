import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { werteHerleitungAus } from '../kalkulation/kennzahl.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import {
  kstSatzParameter,
  type RechtsformEingabe,
  soliAufEst,
  vergleicheRechtsformen,
} from './rechtsform.ts';
import { est } from './tarif.ts';

const BASIS: RechtsformEingabe = {
  jahr: 2026,
  ueberschussCent: eur(30_000),
  zveUebrigCent: eur(60_000),
  splitting: false,
  hebesatzBp: bp(40_000),
  kuerzung: true,
  ausschuettungBp: bp(0),
};

const form = (e: RechtsformEingabe, f: 'PRIVAT' | 'GMBH' | 'HOLDING') => {
  const r = vergleicheRechtsformen(e).find((x) => x.form === f);
  if (!r) throw new Error(f);
  return r;
};

describe('Körperschaftsteuersatz nach Jahr (§ 23 KStG)', () => {
  it('15 % bis 2027, dann je Jahr ein Punkt weniger bis 10 % ab 2032', () => {
    const saetze = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2040].map((j) => pw(kstSatzParameter(j)));
    expect(saetze).toEqual([1_500, 1_500, 1_400, 1_300, 1_200, 1_100, 1_000, 1_000]);
  });
});

describe('Solidaritätszuschlag auf die Einkommensteuer', () => {
  it('bis zur Freigrenze 0, danach Milderungszone, dann 5,5 %', () => {
    expect(soliAufEst(eur(20_350), false)).toBe(0);
    expect(soliAufEst(eur(21_350), false)).toBe(eur(119));
    expect(soliAufEst(eur(60_000), false)).toBe(eur(3_300));
    expect(soliAufEst(eur(40_000), true)).toBe(0);
  });
});

describe('Rechtsform-Vergleich (Golden, von Hand gerechnet)', () => {
  it('GmbH mit erweiterter Kürzung: KSt 15 % und Soli auf Überschuss minus Kosten, keine GewSt', () => {
    const g = form(BASIS, 'GMBH');
    expect(pw('tax.gmbh.kosten.laufend')).toBe(eur(3_000));
    expect(g.kennzahlen['rechtsform.gmbh.kst']?.wert).toBe(eur(4_050));
    expect(g.kennzahlen['rechtsform.gmbh.soli']?.wert).toBe(eur(222.75));
    expect(g.kennzahlen['rechtsform.gmbh.gewst']?.wert).toBe(0);
    expect(g.steuerCent).toBe(eur(4_272.75));
    expect(g.nachSteuerCent).toBe(eur(22_727.25));
    expect(g.inGesellschaftCent).toBe(eur(22_727.25));
    expect(g.davonPrivatCent).toBe(0);
    expect(g.belastungBp).toBe(2_424);
  });

  it('ohne Kürzung: GewSt 3,5 % × 400 % auf den auf 100 Euro abgerundeten Ertrag', () => {
    const g = form({ ...BASIS, kuerzung: false }, 'GMBH');
    expect(g.kennzahlen['rechtsform.gmbh.gewst']?.wert).toBe(eur(3_780));
    const krumm = form({ ...BASIS, kuerzung: false, ueberschussCent: eur(27_049) }, 'GMBH');
    expect(krumm.kennzahlen['rechtsform.gmbh.gewst']?.wert).toBe(eur(3_360));
    expect(krumm.kennzahlen['rechtsform.gmbh.kst']?.wert).toBe(eur(3_607.35));
  });

  it('geschätzte Kosten markieren alle Steuern der Gesellschaft, eigene Kosten nicht', () => {
    for (const s of ['rechtsform.holding.steuerGesamt', 'rechtsform.holding.tochter.kst'])
      expect(form(BASIS, 'HOLDING').kennzahlen[s]?.enthaeltSchaetzung).toBe(true);
    const eigene = { ...BASIS, kostenGmbhCent: eur(2_000), kostenHoldingCent: eur(500) };
    expect(form(eigene, 'HOLDING').kennzahlen['rechtsform.holding.steuerGesamt']?.enthaeltSchaetzung).toBe(
      false,
    );
  });

  it('Hebesatz unter 280 % zählt als Mindesthebesatz', () => {
    const g = form({ ...BASIS, kuerzung: false, hebesatzBp: bp(10_000) }, 'GMBH');
    expect(g.kennzahlen['rechtsform.gmbh.gewst']?.wert).toBe(eur(2_646));
  });

  it('volle Ausschüttung an dich: Abgeltungsteuer über dem Sparer-Pauschbetrag plus Soli', () => {
    const g = form({ ...BASIS, ausschuettungBp: bp(10_000) }, 'GMBH');
    expect(g.kennzahlen['rechtsform.gmbh.kapest']?.wert).toBe(eur(5_431.81));
    expect(g.kennzahlen['rechtsform.gmbh.kapestSoli']?.wert).toBe(eur(298.75));
    expect(g.davonPrivatCent).toBe(eur(16_996.69));
    expect(g.inGesellschaftCent).toBe(0);
  });

  it('2032 mit 10 % Körperschaftsteuer', () => {
    expect(form({ ...BASIS, jahr: 2032 }, 'GMBH').kennzahlen['rechtsform.gmbh.kst']?.wert).toBe(eur(2_700));
  });

  it('Holding: 5 % der Ausschüttung minus Holdingkosten; ohne Kosten mit KSt, Soli und GewSt', () => {
    const mitKosten = form({ ...BASIS, ausschuettungBp: bp(10_000) }, 'HOLDING');
    expect(mitKosten.kennzahlen['rechtsform.holding.pflichtig']?.wert).toBe(eur(1_136.36));
    expect(mitKosten.kennzahlen['rechtsform.holding.steuer']?.wert).toBe(0);
    expect(mitKosten.kostenCent).toBe(eur(4_500));
    expect(mitKosten.nachSteuerCent).toBe(eur(21_227.25));
    const ohneKosten = form(
      { ...BASIS, ausschuettungBp: bp(10_000), kostenHoldingCent: cents(0) },
      'HOLDING',
    );
    expect(ohneKosten.kennzahlen['rechtsform.holding.kst']?.wert).toBe(eur(170.4));
    expect(ohneKosten.kennzahlen['rechtsform.holding.soli']?.wert).toBe(eur(9.37));
    expect(ohneKosten.kennzahlen['rechtsform.holding.gewst']?.wert).toBe(eur(154));
    expect(ohneKosten.davonPrivatCent).toBe(0);
  });

  it('privat: Mehrsteuer aus Tarif und Soli mit und ohne Überschuss', () => {
    const p = form(BASIS, 'PRIVAT');
    const mit = est(eur(90_000), 'DE-2026', 'TARIF').steuerCent;
    const ohne = est(eur(60_000), 'DE-2026', 'TARIF').steuerCent;
    const erwartet = mit - ohne + soliAufEst(mit, false) - soliAufEst(ohne, false);
    expect(p.steuerCent).toBe(erwartet);
    expect(p.nachSteuerCent).toBe(eur(30_000) - erwartet);
    expect(p.kostenCent).toBe(0);
  });

  it('Verlust in der GmbH: keine Steuer (ohne Verlustvortrag)', () => {
    const g = form({ ...BASIS, ueberschussCent: eur(1_000), kuerzung: false }, 'GMBH');
    expect(g.steuerCent).toBe(0);
    expect(g.nachSteuerCent).toBe(eur(-2_000));
    expect(g.belastungBp).toBe(30_000);
  });
});

const eingabeArb = fc.record({
  jahr: fc.integer({ min: 2026, max: 2034 }),
  ueberschussCent: fc.integer({ min: 0, max: 50_000_000 }).map(cents),
  zveUebrigCent: fc.integer({ min: 0, max: 30_000_000 }).map(cents),
  splitting: fc.boolean(),
  hebesatzBp: fc.integer({ min: 20_000, max: 90_000 }).map(bp),
  kuerzung: fc.boolean(),
  ausschuettungBp: fc.integer({ min: 0, max: 10_000 }).map(bp),
});

describe('Rechtsform-Vergleich (Property)', () => {
  it('jede Kennzahl lässt sich aus ihrer Herleitung nachrechnen', () => {
    fc.assert(
      fc.property(eingabeArb, (e) => {
        for (const r of vergleicheRechtsformen(e))
          for (const k of Object.values(r.kennzahlen))
            expect(werteHerleitungAus(k.rechenart, k.herleitung, k.einheit, k.rundung)).toBe(k.wert);
      }),
    );
  });

  it('Steuern nie negativ, Summen stimmen, mehr Überschuss heißt nie weniger Steuer', () => {
    fc.assert(
      fc.property(eingabeArb, fc.integer({ min: 0, max: 5_000_000 }), (e, plus) => {
        const a = vergleicheRechtsformen(e);
        const b = vergleicheRechtsformen({ ...e, ueberschussCent: cents(e.ueberschussCent + plus) });
        a.forEach((r, i) => {
          expect(r.steuerCent).toBeGreaterThanOrEqual(0);
          expect(r.davonPrivatCent + r.inGesellschaftCent).toBe(r.nachSteuerCent);
          expect(r.nachSteuerCent).toBe(e.ueberschussCent - r.kostenCent - r.steuerCent);
          expect(b[i]?.steuerCent ?? 0).toBeGreaterThanOrEqual(r.steuerCent);
        });
      }),
    );
  });
});
