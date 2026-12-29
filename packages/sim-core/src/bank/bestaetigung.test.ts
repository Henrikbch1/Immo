import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { knkFuer } from '../akquise/kaufprozess.ts';
import type { Deal } from '../akquise/typen.ts';
import { wegkaufFaktorBp } from '../akquise/verkaeufer.ts';
import { finanzierungBelegt } from '../angebote/engine.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { vorschau } from '../befehle/vorschau.ts';
import { bucheSofort } from '../buch/konto.ts';
import {
  type AntragEingabe,
  OBJEKT_UNTERLAGEN,
  PERSOENLICHE_UNTERLAGEN,
} from '../kalkulation/bankkennzahlen.ts';
import { kaufnebenkosten } from '../kalkulation/kalkulation.ts';
import { bp, type Cents, cents } from '../kern/geld.ts';
import { dispoRahmen } from '../krise/eskalation.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { StartprofilId } from '../spieler/startprofile.ts';
import { monate, reichesSpiel, weltMit } from '../testhelfer/bestand.ts';
import {
  abstandZurBestaetigung,
  bestaetigungRechnen,
  bestaetigungStand,
  ekHoechstens,
  gueltigeBestaetigungen,
  zielPruefen,
} from './bestaetigung.ts';
import { beziehung } from './beziehung.ts';
import { eigeneBanken, vermittlerBanken } from './profile.ts';
import { pruefe } from './pruefe.ts';
import { antragOhneObjekt, kreditrahmen } from './rahmen.ts';
import type { Bank, Bestaetigung } from './typen.ts';

const WELT = weltMit();
const SEED = '00112233445566778899aabbccddeeff';
const PROFILE: readonly StartprofilId[] = ['S1', 'S2', 'S3', 'S4', 'S5'];
const UNTERLAGEN = [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN];

function start(profilId: StartprofilId = 'S1', seed = SEED): Spielstand {
  return neuesSpiel({ profilId, seed, welt: WELT });
}
function tue(s: Spielstand, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), WELT);
}
function bank(s: Spielstand, id = 'B1'): Bank {
  return s.bank.banken[id] as Bank;
}
function mitBestaetigung(s: Spielstand, bankId = 'B1'): Spielstand {
  return tue(s, { typ: 'bestaetigungAnfragen', bankId, ekEinsatzCent: s.konten.giroCent });
}
function brief(s: Spielstand, bankId = 'B1'): Bestaetigung {
  return s.bank.bestaetigungen?.[bankId] as Bestaetigung;
}
function betraege(s: Spielstand, bankId = 'B1') {
  const e = brief(s, bankId).ergebnis;
  if (e.typ !== 'BESTAETIGT') throw new Error('nicht bestätigt');
  return e;
}
/** Echter Antrag zu einem Objekt zum Marktwert mit frei gewähltem Land, Makler, Preis, Darlehen und Miete. */
function antrag(
  s: Spielstand,
  o: { preis: number; darlehen: number; land: 'HB' | 'NI' | 'NW'; makler: boolean; miete: number },
): AntragEingabe {
  const basis = antragOhneObjekt(s, WELT);
  return {
    ...basis,
    objekt: {
      ...basis.objekt,
      kaufpreisCent: cents(o.preis),
      marktwertCent: cents(o.preis),
      bundesland: o.land,
      maklerSatzBp: o.makler ? bp(357) : null,
      nkmIstMonatCent: cents(o.miete),
      mietvertragVorhanden: true,
    },
    darlehenWunschCent: cents(o.darlehen),
    unterlagen: UNTERLAGEN,
  };
}

describe('Finanzierungsbestätigung: Betrag (Z24 T1)', () => {
  it('liegt nie über dem freien Kreditrahmen und rechnet Kaufpreis = Darlehen + Eigenkapital − Nebenkosten', () => {
    for (const p of PROFILE) {
      const s = start(p);
      for (const b of eigeneBanken(s)) {
        const r = bestaetigungRechnen(s, b, cents(s.konten.giroCent), WELT);
        if (r.ergebnis.typ !== 'BESTAETIGT') continue;
        expect(r.ergebnis.hoechstDarlehenCent).toBeLessThanOrEqual(kreditrahmen(s, b, WELT).freiCent);
        expect(r.explain?.wert).toBe(r.ergebnis.kaufpreisBisCent);
        expect(r.ergebnis.kaufpreisBisCent % 100_000).toBe(0);
      }
    }
  });

  it('nutzt den Rahmen bis auf den letzten Preisschritt aus, wenn der Haushalt die Grenze ist', () => {
    const s = bucheSofort(start('S1'), { art: 'START', betragCent: 200_000_00 });
    const r = bestaetigungRechnen(s, bank(s), cents(s.konten.giroCent), WELT);
    expect(r.ergebnis).toMatchObject({ typ: 'BESTAETIGT', grenze: 'HAUSHALT' });
    if (r.ergebnis.typ !== 'BESTAETIGT') return;
    // Ein Schritt mehr kostet höchstens 1.000 € mal (1 + Nebenkosten): So nah liegt das Darlehen am Rahmen.
    expect(kreditrahmen(s, bank(s), WELT).freiCent - r.ergebnis.hoechstDarlehenCent).toBeLessThan(120_000);
  });

  it('Eigenkapital zählt nur bis Kontostand minus Mindest-Liquidität, mit Spielraum für die Besichtigung', () => {
    const s = start('S1');
    const ek = ekHoechstens(s, bank(s));
    expect(ek).toBeLessThanOrEqual(s.konten.giroCent - bank(s).werte.minPufferCent - 100_000);
    const x = mitBestaetigung(s);
    expect(brief(x).ekEinsatzCent).toBe(ek);
    expect(betraege(x).grenze).toBe('EIGENKAPITAL');
  });

  it('Property: Bleiben Preis, Darlehen und Eigenkapital im Brief, scheitert der Antrag nie an Haushalt oder Liquidität', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PROFILE),
        fc.constantFrom('B1', 'B2', 'B3'),
        fc.integer({ min: 0, max: 30_000_000 }),
        fc.integer({ min: 1, max: 10_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.constantFrom('HB' as const, 'NI' as const, 'NW' as const),
        fc.boolean(),
        fc.integer({ min: 0, max: 150_000 }),
        (p, bankId, mehrGeld, preisBp, ekBp, land, makler, miete) => {
          const s0 = start(p);
          const s = mehrGeld > 0 ? bucheSofort(s0, { art: 'START', betragCent: mehrGeld }) : s0;
          const b = bank(s, bankId);
          const r = bestaetigungRechnen(s, b, cents(s.konten.giroCent), WELT);
          if (r.ergebnis.typ !== 'BESTAETIGT') return;
          const preis = Math.max(100, Math.floor((r.ergebnis.kaufpreisBisCent * preisBp) / 10_000));
          const knk = kaufnebenkosten({
            kaufpreis: cents(preis),
            bundesland: land,
            maklerSatz: makler ? bp(357) : null,
          }).summe.wert;
          const ek = Math.floor((r.ekEinsatzCent * ekBp) / 10_000);
          const darlehen = Math.max(1, preis + knk - ek);
          if (darlehen > r.ergebnis.hoechstDarlehenCent) return;
          const e = pruefe(
            antrag(s, { preis, darlehen, land, makler, miete }),
            b,
            { bauzins10Bp: aktuellerBauzins(s) },
            s.uhr.monat,
          ).entscheidung;
          const codes = 'gruende' in e ? e.gruende.map((g) => g.code) : [];
          expect(codes).not.toContain('HAUSHALT_UNTERDECKUNG_STRESS');
          expect(codes).not.toContain('KEIN_LIQUIDITAETSPUFFER');
        },
      ),
      { numRuns: 400 },
    );
  });

  it('Property: Jeder niedrigere Preis mit demselben Eigenkapital bekommt eine Zusage, der nächste Schritt nicht', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PROFILE),
        fc.integer({ min: 0, max: 20_000_000 }),
        fc.integer({ min: 1, max: 10_000 }),
        (p, mehrGeld, anteil) => {
          const s0 = start(p);
          const s = mehrGeld > 0 ? bucheSofort(s0, { art: 'START', betragCent: mehrGeld }) : s0;
          const r = bestaetigungRechnen(s, bank(s), cents(s.konten.giroCent), WELT);
          if (r.ergebnis.typ !== 'BESTAETIGT') return;
          const preis =
            Math.max(1, Math.floor((r.ergebnis.kaufpreisBisCent * anteil) / 1_000_000_000)) * 100_000;
          expect(['GEHT', 'OHNE_DARLEHEN']).toContain(zielPruefen(s, bank(s), cents(preis), WELT).ergebnis);
          const darueber = zielPruefen(s, bank(s), cents(r.ergebnis.kaufpreisBisCent + 100_000), WELT);
          expect(['BESTAND', 'GEHT_NICHT']).toContain(darueber.ergebnis);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('ohne Überschuss im Haushalt lehnt die Bank ab und nennt den Grund mit Zahlen', () => {
    const s = start('S1');
    const arm = { ...s, spieler: { ...s.spieler, nettoMonatCent: 200_000 } };
    const e = brief(mitBestaetigung(arm)).ergebnis;
    expect(e.typ).toBe('ABGELEHNT');
    if (e.typ !== 'ABGELEHNT') return;
    expect(e.gruende.map((g) => g.code)).toContain('HAUSHALT_UNTERDECKUNG_STRESS');
    expect(gueltigeBestaetigungen(mitBestaetigung(arm), WELT)).toEqual([]);
  });
});

describe('Finanzierungsbestätigung: Befehl und Gültigkeit', () => {
  it('kostet einen Aktionspunkt, bucht nichts, ist nicht umkehrbar und gilt drei Monate', () => {
    const s = start('S2');
    const x = mitBestaetigung(s);
    expect(x.zeit.apFrei).toBe(s.zeit.apFrei - 1);
    expect(x.journal).toEqual(s.journal);
    expect(
      vorschau(s, { typ: 'bestaetigungAnfragen', bankId: 'B1', ekEinsatzCent: 100 }, WELT).irreversibel,
    ).toBe(true);
    expect(bestaetigungStand(x, brief(x), WELT)).toEqual({ typ: 'GILT' });
    expect(bestaetigungStand(monate(x, WELT, 3), brief(x), WELT)).toEqual({ typ: 'GILT' });
    expect(bestaetigungStand(monate(x, WELT, 4), brief(x), WELT)).toEqual({ typ: 'ABGELAUFEN' });
  });

  it('ungültige Eingaben: unbekannte Bank, kein Betrag, mehr als auf dem Konto', () => {
    const s = start();
    const code = (bankId: string, ekEinsatzCent: number) =>
      validieren(s, befehl(s, { typ: 'bestaetigungAnfragen', bankId, ekEinsatzCent }), WELT)?.code;
    expect(code('B9', 100)).toBe('BANK_UNBEKANNT');
    expect(code('B1', 0)).toBe('BETRAG_UNGUELTIG');
    expect(code('B1', s.konten.giroCent + 1)).toBe('GELD_FEHLT');
    expect(code('B1', s.konten.giroCent)).toBeUndefined();
  });

  it('eine Besichtigung entwertet den Brief nicht, eine große Ausgabe schon', () => {
    const x = mitBestaetigung(start('S2'));
    const a = aktiveAngebotIds(x, 'R01')[0] as string;
    const besichtigt = tue(x, { typ: 'besichtigungBuchen', angebotId: a });
    expect(bestaetigungStand(besichtigt, brief(x), WELT)).toEqual({ typ: 'GILT' });
    const teuer = bucheSofort(x, { art: 'START', betragCent: -500_000 });
    expect(bestaetigungStand(teuer, brief(x), WELT)).toEqual({ typ: 'UEBERHOLT', grund: 'EIGENKAPITAL' });
  });

  it('eine neue Rate, ein neues Darlehen oder ein neues Objekt macht den Brief ungültig', () => {
    const x = mitBestaetigung(bucheSofort(start('S1'), { art: 'START', betragCent: 200_000_00 }));
    const mitRate = {
      ...x,
      spieler: { ...x.spieler, finanzen: { ...x.spieler.finanzen, ratenMonatCent: 30_000 } },
    };
    expect(bestaetigungStand(mitRate, brief(x), WELT)).toEqual({ typ: 'UEBERHOLT', grund: 'HAUSHALT' });
    const mitObjekt = { ...x, objekte: { O1: {} } } as unknown as Spielstand;
    expect(bestaetigungStand(mitObjekt, brief(x), WELT)).toEqual({ typ: 'UEBERHOLT', grund: 'KAUF' });
  });
});

describe('Wirkung im Kaufprozess (Z24 T2)', () => {
  it('senkt die Wegkaufrate nur mit Gebot, und nur, wenn der Brief den Preis deckt', () => {
    expect(wegkaufFaktorBp(0, undefined, true)).toBe(10_000);
    for (const n of [1, 2, 3, 6, 20]) {
      expect(wegkaufFaktorBp(n, undefined, true)).toBeLessThan(wegkaufFaktorBp(n));
      expect(wegkaufFaktorBp(n, undefined, false)).toBe(wegkaufFaktorBp(n));
    }
  });

  it('belegt ist die Finanzierung mit Brief über dem Preis oder mit angenommenem Darlehen', () => {
    const deal = (o: Partial<Deal>) => ({ gebote: [{ preisCent: cents(8_000_000) }], ...o }) as Deal;
    expect(finanzierungBelegt(deal({}), 8_000_000)).toBe(true);
    expect(finanzierungBelegt(deal({}), 7_900_000)).toBe(false);
    expect(finanzierungBelegt(deal({ einigungCent: cents(8_500_000) }), 8_000_000)).toBe(false);
    expect(finanzierungBelegt(deal({ darlehenId: 'L1' }), 0)).toBe(true);
  });

  function anfrage(s: Spielstand, viaVermittler = false): Spielstand {
    const a = s.angebote[aktiveAngebotIds(s, 'R01')[0] as string] as Angebot;
    const x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    return tue(x, {
      typ: 'kreditanfrage',
      dealId: 'D1',
      bankIds: ['B1', 'B2', 'B3'],
      wunsch: {
        darlehenCent: cents(Math.floor(a.preisCent / 2)),
        zinsbindungJahre: 10,
        anfTilgungBp: bp(200),
      },
      unterlagen: UNTERLAGEN,
      ...(viaVermittler ? { viaVermittler: true as const } : {}),
    });
  }

  it('die Bank mit Brief antwortet in der kürzesten Zeit, die anderen wie ohne Brief (100 Seeds)', () => {
    let schneller = 0;
    for (let i = 0; i < 100; i++) {
      const seed = i.toString(16).padStart(32, '0');
      const s = start('S2', seed);
      const ohne = anfrage(s).bank.antraege;
      const mit = anfrage(mitBestaetigung(s)).bank.antraege;
      const dauer = (k: (typeof ohne)[string] | undefined) => (k ? k.antwortMonat - k.gestellt : Number.NaN);
      expect(dauer(mit.K1)).toBe(bank(s).werte.bearbeitungMonate[0]);
      expect(dauer(mit.K1)).toBeLessThanOrEqual(dauer(ohne.K1));
      if (dauer(mit.K1) < dauer(ohne.K1)) schneller++;
      expect(mit.K2).toEqual(ohne.K2);
      expect(mit.K3).toEqual(ohne.K3);
    }
    expect(schneller).toBeGreaterThan(0);
  });

  it('Abstand zu einem Angebot: passt nur mit Preis und Darlehen im Brief', () => {
    const s = mitBestaetigung(start('S2'));
    const e = betraege(s);
    const gueltig = gueltigeBestaetigungen(s, WELT);
    const a = s.angebote[aktiveAngebotIds(s, 'R01')[0] as string] as Angebot;
    const drin = abstandZurBestaetigung(gueltig, a, cents(e.kaufpreisBisCent - 1_000_000), WELT, s.uhr.monat);
    expect(drin).toMatchObject({ passt: true, abstandCent: 1_000_000, darlehenFehltCent: 0 });
    const drueber = abstandZurBestaetigung(
      gueltig,
      a,
      cents(e.kaufpreisBisCent + 1_000_000),
      WELT,
      s.uhr.monat,
    );
    expect(drueber).toMatchObject({ passt: false, abstandCent: -1_000_000 });
    expect(abstandZurBestaetigung([], a, a.preisCent, WELT, s.uhr.monat)).toBeNull();
    expect(knkFuer(a, a.preisCent, WELT)).not.toBeNull();
  });

  it('Vermittler: fragt seine Banken zusätzlich an, einmal je Kauf', () => {
    const s = start('S2');
    const x = anfrage(s, true);
    const antraege = Object.values(x.bank.antraege);
    expect(antraege.map((k) => k.bankId)).toEqual(['B1', 'B2', 'B3', 'V1', 'V2', 'V3']);
    expect(antraege.filter((k) => k.ueber === 'VERMITTLER').map((k) => k.bankId)).toEqual(['V1', 'V2', 'V3']);
    expect(eigeneBanken(x).map((b) => b.id)).toEqual(['B1', 'B2', 'B3']);
    // Die eigenen Banken bekommen dieselben Anträge wie ohne Vermittler.
    const ohne = Object.values(anfrage(s).bank.antraege);
    expect(antraege.slice(0, 3)).toEqual(ohne);
    const basis = {
      typ: 'kreditanfrage' as const,
      dealId: 'D1',
      wunsch: { darlehenCent: cents(5_000_000), zinsbindungJahre: 10 as const, anfTilgungBp: bp(200) },
      unterlagen: UNTERLAGEN,
    };
    const code = (daten: BefehlDaten) => validieren(x, befehl(x, daten), WELT)?.code;
    expect(code({ ...basis, bankIds: [], viaVermittler: true })).toBe('ANTRAG_EXISTIERT');
    expect(code({ ...basis, bankIds: ['V1'] })).toBe('BANK_UNBEKANNT');
    expect(code({ typ: 'bestaetigungAnfragen', bankId: 'V1', ekEinsatzCent: 100 })).toBe('BANK_UNBEKANNT');
  });
});

describe('Vermittler: Banken (Z24 T3)', () => {
  it('1.000 Seeds: dieselben Spannen wie deine Banken, im Mittel nicht großzügiger als deine beste', () => {
    let vermittelt = 0;
    let beste = 0;
    for (let i = 0; i < 1_000; i++) {
      const seed = i.toString(16).padStart(32, '0');
      const v = Object.values(vermittlerBanken(seed, 'B'));
      expect(v).toHaveLength(3);
      for (const b of v) {
        expect(b.ueber).toBe('VERMITTLER');
        expect(b.werte.stresszinsBp).toBeGreaterThanOrEqual(500);
        expect(b.werte.stresszinsBp).toBeLessThanOrEqual(600);
        expect(b.werte.ekQuoteWunschBp).toBeGreaterThanOrEqual(2_000);
        expect(b.werte.ekQuoteWunschBp).toBeLessThanOrEqual(3_000);
        vermittelt += b.werte.ekQuoteWunschBp / 3;
      }
      beste += Math.min(...eigeneBanken(start('S1', seed)).map((b) => b.werte.ekQuoteWunschBp));
    }
    expect(vermittelt).toBeGreaterThan(beste);
  }, 60_000);

  it('Beziehungsrabatt gibt es nur bei deinen eigenen Banken', () => {
    const s = reichesSpiel(WELT);
    const darlehen = (bankId: string) =>
      ({
        ...s,
        uhr: { ...s.uhr, monat: 600 },
        bank: { ...s.bank, banken: { ...s.bank.banken, ...vermittlerBanken(SEED, 'B') } },
        darlehen: { L1: { id: 'L1', bankId, status: 'AUSGEZAHLT', auszahlung: 300 } },
      }) as unknown as Spielstand;
    expect(beziehung(darlehen('B1'), 'B1').rabattBp).toBeGreaterThan(0);
    expect(beziehung(darlehen('V1'), 'V1').rabattBp).toBe(0);
  });
});

describe('Bankgespräch (Z24 T4)', () => {
  it('nennt für einen zu hohen Wunschpreis wirksame Hebel, auch Sparen', () => {
    const s = start('S1');
    const preis = cents(betraege(mitBestaetigung(s)).kaufpreisBisCent + 2_000_000);
    const z = zielPruefen(s, bank(s), preis, WELT);
    expect(z.ergebnis).toBe('GEHT_NICHT');
    expect(z.gruende.length).toBeGreaterThan(0);
    const fehlt = z.sparenCent ?? 0;
    expect(fehlt).toBeGreaterThan(0);
    // Der Betrag hält, was er verspricht: Mit so viel mehr auf dem Konto geht es, mit deutlich weniger nicht.
    const mit = (betragCent: number) =>
      zielPruefen(bucheSofort(s, { art: 'START', betragCent }), bank(s), preis, WELT).ergebnis;
    expect(mit(fehlt + 100_000)).toBe('GEHT');
    expect(mit(fehlt - 200_000)).toBe('GEHT_NICHT');
  });

  it('Bankgespräch: Wo der Haushalt die Grenze setzt, fehlt mit gekündigtem Dispo weniger', () => {
    const s = start('S4');
    const z = zielPruefen(s, bank(s), cents(30_000_000), WELT);
    expect(z.sparenCent).not.toBeNull();
    expect(z.sparenOhneRahmenCent ?? Number.POSITIVE_INFINITY).toBeLessThan(z.sparenCent ?? 0);
    const x = tue(s, { typ: 'rahmenKuendigen' });
    expect(zielPruefen(x, bank(x), cents(30_000_000), WELT).sparenCent).toBe(z.sparenOhneRahmenCent);
  });

  it('Dispo kündigen: mehr Rahmen bei jeder Bank, dafür kein Polster mehr im Minus', () => {
    const s = start('S1');
    const x = tue(s, { typ: 'rahmenKuendigen' });
    for (const b of eigeneBanken(s))
      expect(kreditrahmen(x, b, WELT).freiCent).toBeGreaterThan(kreditrahmen(s, b, WELT).freiCent);
    expect(dispoRahmen(s)).toBeGreaterThan(0);
    expect(dispoRahmen(x)).toBe(0);
    expect(validieren(x, befehl(x, { typ: 'rahmenKuendigen' }), WELT)?.code).toBe('RAHMEN_GEKUENDIGT');
    const minus = bucheSofort(s, { art: 'START', betragCent: -(s.konten.giroCent + 100) as Cents });
    expect(validieren(minus, befehl(minus, { typ: 'rahmenKuendigen' }), WELT)?.code).toBe('DISPO_GENUTZT');
  });
});
