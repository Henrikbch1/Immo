import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { afaBisVerkauf } from '../steuer/afa.ts';
import { afaBasisVon } from '../steuer/ergebnis.ts';
import { MPB_GILT, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { erloesWasserfall } from './wasserfall.ts';

const welt = weltMit(MPB_GILT);
let start: Spielstand;
beforeAll(() => {
  start = standMitDarlehen(welt, 24);
});

function wf(s: Spielstand, preis: number, kanal: 'MAKLER' | 'PRIVAT' | 'ZWANG' = 'MAKLER') {
  const e = erloesWasserfall(s, 'O1', cents(preis), plusMonate(s.uhr.monat, 2), kanal);
  if (!e) throw new Error('kein Wasserfall');
  return e;
}

describe('Erlös-Wasserfall (02 §2.16, Z16)', () => {
  it('Σ der Stufen = Netto, und die Herleitung des Nettos stimmt mit der Summe überein (Property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 50_000_00, max: 900_000_00 }), (preis) => {
        const e = wf(start, preis);
        const f = e.wasserfall;
        expect(
          f.preisCent - f.maklerCent - f.notarLoeschungCent - f.restschuldCent - f.vfeCent - f.steuerCent,
        ).toBe(f.nettoCent);
        expect(e.erklaerung.wert).toBe(f.nettoCent);
        expect(e.stufen.makler.wert).toBe(f.maklerCent);
        expect(e.stufen.notar.wert).toBe(f.notarLoeschungCent);
        expect(e.stufen.restschuld.wert).toBe(f.restschuldCent);
        expect(e.stufen.vfe.wert).toBe(f.vfeCent);
        expect(e.stufen.steuer.wert).toBe(f.steuerCent);
        expect(e.stufen.kaution.wert).toBe(0);
      }),
      { numRuns: 40 },
    );
  });

  it('Makler: Satz je Objektart nur im Kanal Makler, Privatverkauf spart ihn', () => {
    const preis = 200_000_00;
    const m = wf(start, preis, 'MAKLER').wasserfall;
    const p = wf(start, preis, 'PRIVAT').wasserfall;
    expect(m.maklerCent).toBe(Math.round((preis * pw('sale.kosten.makler_verkaeufer.ETW')) / 10_000));
    expect(p.maklerCent).toBe(0);
    expect(p.nettoCent).toBeGreaterThan(m.nettoCent);
  });

  it('Mehrfamilienhaus: eigener Satz (frei verhandelbar)', () => {
    const mfh = startMitObjekt(welt, undefined, 'MFH');
    const e = erloesWasserfall(mfh, 'O1', cents(1_000_000_00), plusMonate(mfh.uhr.monat, 2), 'MAKLER');
    expect(e?.wasserfall.maklerCent).toBe(
      Math.round((1_000_000_00 * pw('sale.kosten.makler_verkaeufer.MFH')) / 10_000),
    );
  });

  it('Restschuld und VFE kommen aus der Bank, ohne Darlehen sind sie 0 (INV-05)', () => {
    const e = wf(start, 200_000_00);
    expect(e.wasserfall.restschuldCent).toBe(start.darlehen.L1?.restschuldCent);
    const ohne = { ...start, darlehen: {} };
    const o = wf(ohne, 200_000_00).wasserfall;
    expect(o.restschuldCent).toBe(0);
    expect(o.vfeCent).toBe(0);
  });

  it('Kaution war nie Liquidität: sie wirkt mit 0 auf den Erlös (INV-24)', () => {
    const mit = { ...start, konten: { ...start.konten, treuhand: { MV1: 9_000_00 } } };
    const a = wf(start, 200_000_00).wasserfall;
    const b = wf(mit, 200_000_00).wasserfall;
    expect(b.kautionUndAbgrenzungCent).toBe(0);
    expect(b.nettoCent).toBe(a.nettoCent);
  });

  it('Steuer: Verlust ohne Steuer; hoher Gewinn innerhalb der Frist mit Steuer; die Steuer folgt dem Gewinn', () => {
    const verlust = wf(start, 50_000_00);
    expect(verlust.wasserfall.steuerCent).toBe(0);
    const gewinn = wf(start, 900_000_00);
    expect(gewinn.spekulation.laeuft).toBe(true);
    expect(gewinn.spekulation.gewinnCent).toBeGreaterThan(0);
    expect(gewinn.wasserfall.steuerCent).toBeGreaterThan(0);
    const mehr = wf(start, 1_000_000_00);
    expect(mehr.wasserfall.steuerCent).toBeGreaterThan(gewinn.wasserfall.steuerCent);
  });

  it('nach zehn Jahren ist ein Gewinn steuerfrei', () => {
    const o = start.objekte.O1;
    if (!o) throw new Error('kein Objekt');
    const spaet = erloesWasserfall(start, 'O1', cents(900_000_00), plusMonate(o.nlw, 10 * 12 + 2), 'MAKLER');
    expect(spaet?.spekulation.grund).toBe('FRIST');
    expect(spaet?.wasserfall.steuerCent).toBe(0);
  });

  it('Stichtag: Veräußerung ist die Beurkundung des Verkaufs, nicht der Vollzug (Review Z16)', () => {
    const o = start.objekte.O1;
    if (!o) throw new Error('kein Objekt');
    const anschaffung = start.deals[o.dealId]?.termine.beurkundet ?? o.nlw;
    const frei = plusMonate(anschaffung, 10 * 12 + 1);
    // Vertrag einen Monat vor Fristende, Übergabe danach: steuerbar
    const knapp = erloesWasserfall(start, 'O1', cents(900_000_00), plusMonate(frei, 1), 'MAKLER', {
      beurkundung: plusMonate(frei, -1),
    });
    expect(knapp?.spekulation.steuerbar).toBe(true);
    expect(knapp?.wasserfall.steuerCent).toBeGreaterThan(0);
    // ohne Angabe gilt Vollzug minus `sale.vollzug.monate`
    const ohne = erloesWasserfall(start, 'O1', cents(900_000_00), frei, 'MAKLER');
    expect(ohne?.veraeusserungMonat).toBe(plusMonate(frei, -pw('sale.vollzug.monate')));
    expect(ohne?.spekulation.steuerbar).toBe(true);
    const danach = erloesWasserfall(start, 'O1', cents(900_000_00), plusMonate(frei, 1), 'MAKLER', {
      beurkundung: frei,
    });
    expect(danach?.spekulation.grund).toBe('FRIST');
  });

  it('Eigennutzung: selbst bewohnt bis zum Verkauf, dann steuerfrei auch innerhalb der Frist', () => {
    const o = start.objekte.O1;
    if (!o) throw new Error('kein Objekt');
    const selbst: Spielstand = {
      ...start,
      objekte: { ...start.objekte, O1: { ...o, eigennutzung: [{ ab: o.nlw }] } },
    };
    const e = wf(selbst, 900_000_00);
    expect(e.spekulation.grund).toBe('EIGENNUTZUNG');
    expect(e.wasserfall.steuerCent).toBe(0);
    // Z29: In den Monaten der Eigennutzung läuft keine AfA, der rechnerische Gewinn ist um genau sie kleiner.
    const vermietet = wf(start, 900_000_00).spekulation;
    const ende = plusMonate(start.uhr.monat, 2);
    const basis = afaBasisVon(start, 'O1', ende);
    if (!basis) throw new Error('keine Basis');
    expect(vermietet.gewinnCent - e.spekulation.gewinnCent).toBe(afaBisVerkauf({ ...basis, ende }));
  });

  it('Privatverkauf: das Inserat steht im Wasserfall und mindert den Gewinn nach § 23 (Review Z16)', () => {
    const p = wf(start, 900_000_00, 'PRIVAT');
    const m = wf(start, 900_000_00, 'MAKLER');
    const inserat = pw('sale.kosten.inserat');
    expect(p.wasserfall.inseratCent).toBe(inserat);
    expect(m.wasserfall.inseratCent).toBe(0);
    expect(p.stufen.inserat.wert).toBe(inserat);
    const f = p.wasserfall;
    expect(
      f.preisCent - f.inseratCent - f.notarLoeschungCent - f.restschuldCent - f.vfeCent - f.steuerCent,
    ).toBe(f.nettoCent);
    expect(p.erklaerung.wert).toBe(f.nettoCent);
    expect(p.spekulation.gewinnCent).toBe(m.spekulation.gewinnCent + m.wasserfall.maklerCent - inserat);
  });

  it('Vorschau ist hash-neutral (INV-08)', () => {
    const vorher = pruefsumme(start);
    wf(start, 250_000_00);
    expect(pruefsumme(start)).toBe(vorher);
  });

  it('unbekanntes Objekt: null', () => {
    expect(erloesWasserfall(start, 'O9', cents(1), start.uhr.monat)).toBeNull();
  });
});
