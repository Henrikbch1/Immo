import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents, eur } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { vermoegenswasserfall } from '../projektion/jahresbericht.ts';
import { objektDetail } from '../projektion/objektDetail.ts';
import { portfolio } from '../projektion/portfolio.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { STARTPROFIL_IDS } from '../spieler/startprofile.ts';
import { afaBasisVon } from '../steuer/ergebnis.ts';
import { fenster15Stand } from '../steuer/fenster15.ts';
import { MPB_GILT, monate, tue, weltMit } from '../testhelfer/bestand.ts';
import { erloesWasserfall } from '../verkauf/wasserfall.ts';
import { rasterFuer } from '../wertung/raster.ts';
import { ERBE_DEAL_ID } from './erbe.ts';

const WELT = weltMit(MPB_GILT);
const SEEDS = ['00112233445566778899aabbccddeeff', '5eed0000000000000000000000000a01', 'ab'.repeat(16)];
const s5 = (seed = SEEDS[0] as string): Spielstand => neuesSpiel({ profilId: 'S5', seed, welt: WELT });

describe('Geerbte Wohnung im Startprofil S5 (B-07, O-03)', () => {
  it('steht vermietet und schuldenfrei im Startbestand, ohne Kauf und ohne Buchung', () => {
    for (const seed of SEEDS) {
      const s = s5(seed);
      expect(Object.keys(s.objekte)).toEqual(['O1']);
      const o = s.objekte.O1;
      expect(o).toMatchObject({ dealId: ERBE_DEAL_ID, darlehenIds: [], nlw: s.uhr.monat, knkCent: 0 });
      expect(s.deals).toEqual({});
      expect(s.einheiten.E1?.status).toBe('AKTIV');
      expect(s.mietvertraege.MV1?.beginn).toBeLessThan(s.uhr.monat);
      expect(s.konten.treuhand.MV1).toBeGreaterThan(0);
      expect(s.journal).toHaveLength(1);
      expect(s.konten.giroCent).toBe(eur(30_000));
      const d = objektDetail(s, WELT, 'O1');
      expect(d.restschuldCent).toBe(0);
      expect(d.marktwert.vonCent).toBeLessThan(o?.erbe?.wertCent ?? 0);
      expect(d.marktwert.bisCent).toBeGreaterThan(o?.erbe?.wertCent ?? 0);
      expect(Object.values(s.posteingang).map((n) => n.code)).toEqual(['WILLKOMMEN', 'ERBE_ETW']);
      // Am Markt steht sie nicht, und der Erblasser konnte nur kaufen, was schon stand.
      expect(aktiveAngebotIds(s, 'R01')).not.toContain(o?.angebotId);
      expect(s.einheiten.E1?.baujahr).toBeLessThanOrEqual(2011);
    }
  });

  it('nur S5 und nur mit Welt; gleicher Seed, gleicher Stand', () => {
    for (const profilId of STARTPROFIL_IDS.filter((p) => p !== 'S5'))
      expect(neuesSpiel({ profilId, seed: SEEDS[0] as string, welt: WELT }).objekte).toEqual({});
    expect(neuesSpiel({ profilId: 'S5', seed: SEEDS[0] as string }).objekte).toEqual({});
    expect(spielstandHash(s5())).toBe(spielstandHash(s5()));
    expect(spielstandHash(s5(SEEDS[1]))).not.toBe(spielstandHash(s5()));
  });

  it('vor dem ersten Monatsabschluss ist der Cashflow offen, nicht 0 € und kein Plus', () => {
    const vorher = s5();
    expect(objektDetail(vorher, WELT, 'O1').cashflowIst.offen).toBe(true);
    expect(portfolio(vorher, WELT).zeilen[0]?.bewertung.CASHFLOW.code).toBe('cashflow.offen');
    const nachher = monate(vorher, WELT, 1);
    expect(objektDetail(nachher, WELT, 'O1').cashflowIst.offen).toBe(false);
    expect(portfolio(nachher, WELT).zeilen[0]?.bewertung.CASHFLOW.code).not.toBe('cashflow.offen');
  });

  it('bringt ab dem ersten Monat Miete und kostet Hausgeld, über drei Jahre ohne verletzte Invariante', () => {
    let s = monate(s5(), WELT, 1);
    const arten = s.journal.filter((b) => b.objektId === 'O1').map((b) => b.art);
    expect(arten).toContain('MIETE_KALT');
    expect(arten).toContain('HAUSGELD_NICHT_UMLAGEF');
    for (const seed of SEEDS) {
      s = monate(s5(seed), WELT, 36);
      expect(s.angebote[s.objekte.O1?.angebotId ?? '']).toBeDefined();
      expect(s.uhr.monat).toBe(plusMonate(s.meta.startMonat, 36));
    }
  });

  it('Steuer folgt dem Erblasser: AfA auf seinen Preis, keine Spekulationsfrist, kein 15-Prozent-Fenster', () => {
    const s = monate(s5(), WELT, 14);
    const o = s.objekte.O1;
    const wert = o?.erbe?.wertCent ?? 0;
    expect(o?.kaufpreisCent).toBe(Math.round((wert * pw('spieler.S5.erbe.preisfaktor')) / 10_000));
    const afa = afaBasisVon(s, 'O1', s.uhr.monat);
    expect((afa?.gebaeudeAkCent ?? 0) + (afa?.bodenAkCent ?? 0)).toBe(o?.kaufpreisCent);
    expect(fenster15Stand(s, 'O1', s.uhr.monat)).toBeUndefined();
    const w = erloesWasserfall(s, 'O1', cents(wert), plusMonate(s.uhr.monat, 3));
    expect(w?.spekulation).toMatchObject({ steuerbar: false, grund: 'FRIST' });
  });

  it('zählt nicht als Kauf und nicht als Wertzuwachs', () => {
    const s = monate(s5(), WELT, 3);
    const w = vermoegenswasserfall(s, 2026);
    const wert = s.objekte.O1?.erbe?.wertCent ?? 0;
    expect(w?.anfangCent).toBe(eur(30_000) + wert);
    expect(w?.posten.reduce((a, p) => (p.art === 'summe' ? a : a + p.cent), 0)).toBe(w?.endeCent);
    expect(Math.abs(w?.posten.find((p) => p.id === 'wertaenderung')?.cent ?? wert)).toBeLessThan(wert / 10);
    const pruefung = rasterFuer(s, {
      von: s.meta.startMonat,
      bisExklusiv: s.uhr.monat,
      giroEndeCent: s.konten.giroCent,
      marktwertCent: cents(wert),
      restschuldCent: cents(0),
      objekte: 1,
    }).find((z) => z.id === 'PRUEFUNG');
    expect(pruefung?.stufe).toBe('OFFEN');
    const delta = portfolio(s, WELT).zeilen[0]?.werte.WERT.find(
      (k) => k.schluessel === 'portfolio.deltaSeitKauf',
    )?.wert;
    expect(Math.abs(delta ?? 9_999)).toBeLessThan(1_000);
  });

  it('der erste Kauf wird das zweite Objekt mit eigenem Mietvertrag', () => {
    let s = bucheSofort(s5(), { art: 'START', betragCent: eur(2_000_000) });
    const id = aktiveAngebotIds(s, 'R01').find((x) => s.angebote[x]?.objektart === 'ETW') as string;
    s = tue(s, WELT, { typ: 'dealStarten', angebotId: id });
    s = tue(s, WELT, { typ: 'kaufangebot', dealId: 'D1', preisCent: s.angebote[id]?.preisCent as never });
    for (let i = 0; i < 9 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monate(s, WELT, 1);
    s = tue(s, WELT, { typ: 'beurkunden', dealId: 'D1' });
    for (let i = 0; i < 8 && !s.objekte.O2; i++) s = monate(s, WELT, 1);
    expect(Object.keys(s.objekte)).toEqual(['O1', 'O2']);
    expect(s.einheiten.E2?.objektId).toBe('O2');
  });
});
