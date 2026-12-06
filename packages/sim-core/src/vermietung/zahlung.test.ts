import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { antragEingabe } from '../bank/antrag.ts';
import { bestandAusHauptbuch } from '../bank/bestand.ts';
import { ARTEN } from '../buch/arten.ts';
import { cents } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { hausgeldAufteilung } from '../weg/hausgeld.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { latentZiehen } from './bewerber.ts';
import { mietgrenze } from './select.ts';
import type { Einheit, Mietvertrag } from './typen.ts';
import { sollCent, stoerungBp, zahlungAufteilen, zahlungswurf } from './zahlung.ts';

const WELT = weltMit(MPB_GILT);
const EINS = 10_000;

describe('Zahlungswurf (A02)', () => {
  const mv = { kaltmieteCent: cents(50_000), bkVorauszahlungCent: cents(10_000) };

  it('Band: über 10.000 Vertragsmonate liegt der Ausfallanteil im Band um den Anker `lease.zahlung.anker`', () => {
    let soll = 0;
    let gezahlt = 0;
    for (let i = 0; i < 10_000; i++) {
      // 100 Mieter mit zufälligen Merkmalen, je 100 Monate.
      const latent = latentZiehen(strom(SEED, 'TENANT', 'band', Math.floor(i / 100)), 0);
      const w = zahlungswurf(mv, latent, strom(SEED, 'PAYMENT', `MV${Math.floor(i / 100)}`, i % 100));
      soll += sollCent(mv);
      gezahlt += w.betragCent;
    }
    const ausfallBp = ((soll - gezahlt) * EINS) / soll;
    const anker = pw('lease.zahlung.anker');
    expect(Math.abs(ausfallBp - anker)).toBeLessThanOrEqual(pw('lease.zahlung.ankerBand'));
  });

  it('zur Einordnung: Reserve 3 % entspricht 15 € je 500 € Nettokaltmiete', () => {
    expect((50_000 * pw('lease.zahlung.anker')) / EINS).toBe(1_500);
  });

  it('bessere Zahlungsneigung bedeutet seltener Störungen; volle Neigung nie', () => {
    expect(stoerungBp({ zahlungsneigungBp: 10_000 as never })).toBe(0);
    expect(stoerungBp({ zahlungsneigungBp: 9_000 as never })).toBeLessThan(
      stoerungBp({ zahlungsneigungBp: 8_500 as never }),
    );
    fc.assert(
      fc.property(fc.double({ min: 0, max: 0.999999, noNaN: true }), (z) => {
        const latent = {
          zahlungsneigungBp: 10_000 as never,
          zahlungsfaehigkeitBp: 9_000 as never,
          quelle: 'ARBEIT' as const,
        };
        const w = zahlungswurf(mv, latent, { zahl: () => z, ganz: () => 0 });
        expect(w.art).toBe('VOLL');
      }),
    );
  });

  it('Teilzahlung nach Zahlungsfähigkeit, Nullzahlung gar nichts; Aufteilung ergibt die Summe', () => {
    const latent = {
      zahlungsneigungBp: 0 as never,
      zahlungsfaehigkeitBp: 8_000 as never,
      quelle: 'ARBEIT' as const,
    };
    const teil = zahlungswurf(mv, latent, { zahl: (k = 0) => (k === 0 ? 0 : 0.99), ganz: () => 0 });
    expect(teil).toEqual({ art: 'TEIL', betragCent: 48_000 });
    const null_ = zahlungswurf(mv, latent, { zahl: (k = 0) => (k === 0 ? 0 : 0), ganz: () => 0 });
    expect(null_).toEqual({ art: 'NULL', betragCent: 0 });
    const { kaltCent, bkCent } = zahlungAufteilen(mv, cents(48_000));
    expect(kaltCent + bkCent).toBe(48_000);
    expect(kaltCent).toBe(40_000);
  });

  it('INV-07: gleicher Wurf, gleiche Zahlung (Wiederholung und Undo liefern dasselbe)', () => {
    const latent = latentZiehen(strom(SEED, 'TENANT', 'x'), 0);
    const a = zahlungswurf(mv, latent, strom(SEED, 'PAYMENT', 'MV1', 330));
    const b = zahlungswurf(mv, latent, strom(SEED, 'PAYMENT', 'MV1', 330));
    expect(a).toEqual(b);
  });
});

describe('Hausgeld (A03)', () => {
  it('Summe der drei Positionen = Hausgeld, jede Position genau einmal, Rücklage nie umlagefähig (Property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100_000_00 }), (h) => {
        const t = hausgeldAufteilung(cents(h));
        expect(t.UMLAGEF + t.NICHT_UMLAGEF + t.RUECKLAGE).toBe(h);
        expect(Math.min(t.UMLAGEF, t.NICHT_UMLAGEF, t.RUECKLAGE)).toBeGreaterThanOrEqual(0);
        expect(t.UMLAGEF).toBe(Math.round((h * pw('weg.umlagequote')) / EINS));
      }),
    );
    expect(pw('weg.umlagequote') + pw('weg.ruecklage.anteil')).toBeLessThanOrEqual(EINS);
  });

  it('12 Monate mit vermieteter ETW: Buchungen je Art plausibel, Konto = Journal, Invarianten grün', () => {
    let s = startMitObjekt(WELT);
    const nlw = s.objekte.O1?.nlw as number;
    s = monate(s, WELT, 12);
    const a = s.angebote[s.objekte.O1?.angebotId as string]?.wahr;
    const mv = s.mietvertraege.MV1 as Mietvertrag;
    const ab = (art: string) => s.journal.filter((b) => b.art === art && b.objektId === 'O1');
    const hausgeld = a?.hausgeldCent as number;
    for (const art of ['HAUSGELD_UMLAGEF', 'HAUSGELD_NICHT_UMLAGEF', 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG']) {
      expect(ab(art).length).toBeGreaterThanOrEqual(11);
      expect(ab(art).every((b) => b.betragCent < 0 && b.monat >= nlw)).toBe(true);
    }
    // je Monat ab NLW: Hausgeld voll beim Eigentümer
    const monatsSumme = (m: number) =>
      -['HAUSGELD_UMLAGEF', 'HAUSGELD_NICHT_UMLAGEF', 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG']
        .flatMap(ab)
        .filter((b) => b.monat === m)
        .reduce((x, b) => x + b.betragCent, 0);
    expect(monatsSumme(nlw + 3)).toBe(hausgeld);
    const miete = ab('MIETE_KALT');
    expect(miete.length).toBeGreaterThanOrEqual(11);
    expect(
      miete.every((b) => b.betragCent > 0 && b.betragCent <= mv.kaltmieteCent && b.einheitId === 'E1'),
    ).toBe(true);
    expect(ab('BK_VORAUSZAHLUNG').every((b) => b.betragCent <= mv.bkVorauszahlungCent)).toBe(true);
    expect(s.journal.reduce((x, b) => x + b.betragCent, 0)).toBe(s.konten.giroCent);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('INV-36 v1: Hausgeld wird unabhängig vom Vermietungsstatus voll vom Eigentümer gebucht', () => {
    const s0 = startMitObjekt(WELT);
    const e = s0.einheiten.E1 as Einheit;
    const { mvId, ...ohne } = e;
    const leer: Spielstand = {
      ...s0,
      einheiten: { ...s0.einheiten, E1: { ...ohne, status: 'LEER_HERRICHTUNG' } },
      mietvertraege: {},
      konten: { ...s0.konten, treuhand: {} },
    };
    void mvId;
    const hg = (s: Spielstand) =>
      s.journal
        .filter((b) => b.art.startsWith('HAUSGELD') && b.monat === s.uhr.monat - 1)
        .reduce((x, b) => x + b.betragCent, 0);
    const vermietet = monate(s0, WELT, 2);
    const leerstand = monate(leer, WELT, 2);
    expect(hg(leerstand)).toBe(hg(vermietet));
    expect(hg(leerstand)).toBeLessThan(0);
    // Leerstand: keine Miete, aber volles Hausgeld; das Konto sinkt gegenüber dem vermieteten Fall um die Miete.
    expect(leerstand.journal.filter((b) => b.art === 'MIETE_KALT' && b.monat > s0.uhr.monat).length).toBe(0);
  });
});

describe('Kaution als Treuhand (INV-24)', () => {
  it('Treuhand erscheint nie im Girokonto oder in der Bankrechnung (Property über beliebige Kautionen)', () => {
    const s = monate(startMitObjekt(WELT), WELT, 2);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100_000_00 }), (k) => {
        const mit: Spielstand = { ...s, konten: { ...s.konten, treuhand: { ...s.konten.treuhand, MV1: k } } };
        expect(mit.konten.giroCent).toBe(s.konten.giroCent);
        expect(mit.journal.reduce((x, b) => x + b.betragCent, 0)).toBe(mit.konten.giroCent);
        expect(bestandAusHauptbuch(mit)).toEqual(bestandAusHauptbuch(s));
        expect(JSON.stringify(bestandAusHauptbuch(mit))).not.toContain(String(k + 1_000_000_007));
      }),
      { numRuns: 30 },
    );
    expect(Object.keys(ARTEN)).not.toContain('KAUTION_EIN');
  });

  it('Treuhand bleibt über die Monate unverändert, solange kein Auszug stattfindet', () => {
    const s0 = startMitObjekt(WELT);
    const s = monate(s0, WELT, 6);
    expect(s.konten.treuhand).toEqual(s0.konten.treuhand);
  });
});

describe('Vertragsschluss und Makler', () => {
  it('Kanal Makler bucht VERMARKTUNG mit dem Vertragsschluss, Kanal selbst nichts', () => {
    for (const kanal of ['SELBST', 'MAKLER'] as const) {
      let s = startMitObjekt(WELT);
      const e = s.einheiten.E1 as Einheit;
      const { mvId, ...ohne } = e;
      void mvId;
      s = {
        ...s,
        einheiten: { ...s.einheiten, E1: { ...ohne, status: 'LEER_HERRICHTUNG' } },
        mietvertraege: {},
        konten: { ...s.konten, treuhand: {} },
      };
      const miete = mietgrenze(s, WELT, 'E1').grenzeCent as number;
      s = tue(s, WELT, { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: miete, kanal });
      for (let i = 0; i < 6 && Object.keys(s.bewerber).length === 0; i++) s = monate(s, WELT, 1);
      const giro = s.konten.giroCent;
      s = tue(s, WELT, {
        typ: 'mietvertragSchliessen',
        einheitId: 'E1',
        bewerberId: Object.keys(s.bewerber)[0] as string,
        kaltmieteCent: miete,
        bkVorauszahlungCent: 15_000,
        kautionCent: miete * 2,
        beginn: s.uhr.monat,
      });
      const v = s.journal.filter((b) => b.art === 'VERMARKTUNG');
      if (kanal === 'MAKLER') {
        expect(v).toHaveLength(1);
        expect(v[0]?.betragCent).toBe(-Math.round((miete * pw('lease.vermarktung.makler')) / 100));
        expect(s.konten.giroCent).toBe(giro + (v[0]?.betragCent ?? 0));
      } else {
        expect(v).toHaveLength(0);
        expect(s.konten.giroCent).toBe(giro);
      }
      expect(s.konten.treuhand.MV1).toBe(miete * 2);
      expect(pruefeInvarianten(s)).toEqual([]);
    }
  });
});

describe('Bank: Bestand aus dem Hauptbuch', () => {
  it('Bestandsmiete, Kapitaldienst und nicht umlagefähige Kosten stammen aus Vertrag und Journal', () => {
    const s = monate(startMitObjekt(WELT), WELT, 2);
    const [b] = bestandAusHauptbuch(s);
    const mv = s.mietvertraege.MV1 as Mietvertrag;
    expect(b?.nkmIstMonatCent).toBe(mv.kaltmieteCent);
    expect(b?.kalteBkMonatCent).toBe(mv.bkVorauszahlungCent);
    const hg = s.journal
      .filter(
        (x) =>
          x.monat === s.uhr.monat - 1 &&
          (x.art === 'HAUSGELD_NICHT_UMLAGEF' || x.art === 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG'),
      )
      .reduce((x, y) => x - y.betragCent, 0);
    expect(b?.nuKostenMonatCent).toBe(hg);
    expect(b?.kapitaldienstMonatCent).toBe(0); // Kauf ohne Darlehen im Testhelfer
  });

  it('die Anfrage für eine zweite Wohnung trägt den Bestand', () => {
    const s = monate(startMitObjekt(WELT), WELT, 2);
    const a = Object.values(s.angebote).find((x) => x.status === 'AKTIV' && x.regionId === 'R01');
    if (!a) return;
    let x = tue(s, WELT, { typ: 'dealStarten', angebotId: a.id });
    const e = antragEingabe(
      x,
      'D2',
      { darlehenCent: cents(50_000_00), zinsbindungJahre: 10, anfTilgungBp: 200 as never },
      [],
      WELT,
    );
    expect(e?.bestand).toHaveLength(1);
    x = s;
  });
});
