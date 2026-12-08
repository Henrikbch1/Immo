import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { bp, type Cents, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { hebel } from './hebel.ts';
import { profilMitte } from './profile.ts';
import { maxDarlehen, pflichtUnterlagen, pruefe } from './pruefe.ts';
import type { Bank, Begruendungscode, Entscheidung } from './typen.ts';

const MONAT = 322 as MonthIndex;
const MARKT = { bauzins10Bp: bp(430) };
const bank = (profil: 'A' | 'B'): Bank => ({ id: 'B1', typ: 'REGIONAL', profil, werte: profilMitte(profil) });
const A = bank('A');
const B = bank('B');

/** Guter Antrag bei Profil B: 100.000 € Kaufpreis, 70.000 € Darlehen, hohes Netto. */
function gut(): AntragEingabe {
  const e: AntragEingabe = {
    objekt: {
      kaufpreisCent: eur(100_000),
      marktwertCent: eur(100_000),
      bundesland: 'HB',
      nkmIstMonatCent: eur(500),
      kalteBkMonatCent: eur(80),
      mietvertragVorhanden: true,
      maklerSatzBp: null,
    },
    darlehenWunschCent: eur(70_000),
    zinsbindungJahre: 10,
    anfTilgungBp: bp(200),
    ekEinsatzCent: eur(37_500),
    person: {
      nettoMonatCent: eur(4_500),
      beschaeftigung: 'UNBEFRISTET',
      personen: 1,
      wohnkostenMonatCent: eur(800),
      lebenshaltungIstMonatCent: eur(1_550),
      ratenMonatCent: cents(0),
      dispoRahmenCent: cents(0),
      kartenRahmenCent: cents(0),
      schufaNegativ: false,
    },
    liquideCent: eur(60_000),
    bestand: [],
    unterlagen: [],
  };
  return { ...e, unterlagen: pflichtUnterlagen(e) };
}

/** Setzt das Netto so, dass der Überschuss der Bank genau `ziel` beträgt (die Rechnung ist linear im Netto). */
function mitUeberschuss(a: AntragEingabe, b: Bank, ziel: Cents): AntragEingabe {
  const ist = pruefe(a, b, MARKT, MONAT).rechnung.ueberschuss.wert;
  return { ...a, person: { ...a.person, nettoMonatCent: cents(a.person.nettoMonatCent + ziel - ist) } };
}

const haupt = (e: Entscheidung): Begruendungscode | undefined =>
  e.typ === 'ABSAGE' || e.typ === 'GEGENANGEBOT' ? e.gruende[0]?.code : undefined;

describe('pruefe: Entscheidung und Hauptgrund', () => {
  it('guter Antrag: Zusage mit Rate, Zinsbindung, Gültigkeit und Auflage', () => {
    const r = pruefe(gut(), B, MARKT, MONAT);
    expect(r.entscheidung.typ).toBe('ZUSAGE');
    if (r.entscheidung.typ !== 'ZUSAGE') return;
    expect(r.entscheidung.darlehenCent).toBe(eur(70_000));
    expect(r.entscheidung.sollzinsBp).toBe(430); // Auslauf 70.000 ÷ 90.000 = 77,8 % → Stufe bis 80 %, Aufschlag 0
    expect(r.entscheidung.rateCent).toBe(eur((70_000 * 0.063) / 12));
    expect(r.entscheidung.gueltigBis).toBe(MONAT + pw('bank.angebot.gueltigMonate'));
    expect(r.entscheidung.auflagen).toContain('BESTAETIGUNG_VOR_NOTAR');
    expect(r.schritte.map((s) => s.id)).toEqual([
      'PS0',
      'PS1',
      'PS2',
      'PS3',
      'PS4',
      'PS5',
      'PS6',
      'PS7',
      'PS8',
      'PS9',
    ]);
    expect(r.schritte.every((s) => s.ok)).toBe(true);
  });

  it('PS0: fehlende Pflichtunterlage ergibt Rückfrage mit Liste, nie Absage', () => {
    const e = gut();
    const r = pruefe(
      { ...e, unterlagen: e.unterlagen.filter((u) => u !== 'GEHALTSNACHWEISE' && u !== 'MIETVERTRAG') },
      B,
      MARKT,
      MONAT,
    );
    expect(r.entscheidung).toEqual({ typ: 'RUECKFRAGE', fehlend: ['GEHALTSNACHWEISE', 'MIETVERTRAG'] });
    expect(
      pruefe({ ...gut(), unterlagen: [], person: { ...gut().person, schufaNegativ: true } }, B, MARKT, MONAT)
        .entscheidung.typ,
    ).toBe('RUECKFRAGE');
    expect(pflichtUnterlagen({ objekt: { ...gut().objekt, mietvertragVorhanden: false } })).not.toContain(
      'MIETVERTRAG',
    );
  });

  it('PS1: SCHUFA, Probezeit, Befristung, zu kurze Selbständigkeit sind Absagen mit Zahl', () => {
    const p = (x: Partial<AntragEingabe['person']>) => ({ ...gut(), person: { ...gut().person, ...x } });
    expect(haupt(pruefe(p({ schufaNegativ: true }), B, MARKT, MONAT).entscheidung)).toBe('SCHUFA');
    expect(haupt(pruefe(p({ beschaeftigung: 'PROBEZEIT' }), B, MARKT, MONAT).entscheidung)).toBe(
      'BESCHAEFTIGUNG_NICHT_GEFESTIGT',
    );
    expect(haupt(pruefe(p({ beschaeftigung: 'BEFRISTET' }), B, MARKT, MONAT).entscheidung)).toBe(
      'BESCHAEFTIGUNG_NICHT_GEFESTIGT',
    );
    const kurz = pruefe(
      p({ beschaeftigung: 'SELBSTSTAENDIG', jahreSelbststaendig: 1 }),
      B,
      MARKT,
      MONAT,
    ).entscheidung;
    expect(haupt(kurz)).toBe('SELBSTSTAENDIG_ZU_KURZ');
    expect(kurz.typ === 'ABSAGE' && kurz.gruende[0]?.zahlen).toEqual({
      jahre: 1,
      minJahre: B.werte.minJahreSelbststaendig,
    });
    expect(
      pruefe(p({ beschaeftigung: 'SELBSTSTAENDIG', jahreSelbststaendig: 5 }), B, MARKT, MONAT).entscheidung
        .typ,
    ).toBe('ZUSAGE');
  });

  it('HAUSHALT_UNTERDECKUNG_STRESS: Überschuss unter null, Gegenangebot mit kleinerem Darlehen oder Absage', () => {
    const e = mitUeberschuss(gut(), B, eur(-50));
    const r = pruefe(e, B, MARKT, MONAT);
    expect(haupt(r.entscheidung)).toBe('HAUSHALT_UNTERDECKUNG_STRESS');
    expect(r.schritte.find((s) => s.id === 'PS5')?.ok).toBe(false);
    if (r.entscheidung.typ === 'GEGENANGEBOT')
      expect(r.entscheidung.maxDarlehenCent).toBeLessThan(eur(70_000));
  });

  it('KEIN_LIQUIDITAETSPUFFER: Eigenkapital reicht, aber nichts bleibt übrig', () => {
    const e = gut();
    const knk = pruefe(e, B, MARKT, MONAT).rechnung.knk.wert;
    const ek = e.objekt.kaufpreisCent + knk - e.darlehenWunschCent;
    const r = pruefe({ ...e, liquideCent: cents(ek + eur(3_000)) }, B, MARKT, MONAT);
    expect(haupt(r.entscheidung)).toBe('KEIN_LIQUIDITAETSPUFFER');
    expect(r.entscheidung.typ).toBe('ABSAGE'); // kein Gegenangebot: weniger Darlehen braucht mehr Eigenkapital
  });

  it('EK_DECKT_NEBENKOSTEN_NICHT: Darlehen über dem Kaufpreis, Nebenkosten nicht mitfinanziert; nur ein Grund dafür', () => {
    const e = { ...gut(), darlehenWunschCent: eur(102_000) };
    const r = pruefe(e, B, MARKT, MONAT);
    expect(haupt(r.entscheidung)).toBe('EK_DECKT_NEBENKOSTEN_NICHT');
    if (r.entscheidung.typ === 'ABSAGE' || r.entscheidung.typ === 'GEGENANGEBOT') {
      expect(r.entscheidung.gruende.map((x) => x.code)).not.toContain('NEBENKOSTEN_NICHT_FINANZIERBAR');
    }
  });

  it('VOLLFINANZIERUNG_OHNE_TOP_BONITAET: Profil B, hohe Beleihung, Überschuss unter der Reserve', () => {
    const e = mitUeberschuss(
      { ...gut(), darlehenWunschCent: eur(88_000), liquideCent: eur(60_000) },
      B,
      eur(100),
    );
    const r = pruefe(e, B, MARKT, MONAT);
    expect(haupt(r.entscheidung)).toBe('VOLLFINANZIERUNG_OHNE_TOP_BONITAET');
    // mit sehr guter Bonität (Überschuss über der Reserve) geht dieselbe Finanzierung durch, mit Zinsaufschlag
    const top = pruefe(mitUeberschuss(e, B, eur(2_000)), B, MARKT, MONAT);
    expect(top.entscheidung.typ).toBe('ZUSAGE');
    if (top.entscheidung.typ === 'ZUSAGE') expect(top.entscheidung.sollzinsBp).toBeGreaterThan(430);
  });

  it('DARLEHEN_UEBER_BELEIHUNGSWERT: Profil A, Darlehen über 80 % des Marktwerts, Bonität nicht sehr gut', () => {
    const e = mitUeberschuss({ ...gut(), darlehenWunschCent: eur(90_000) }, A, eur(200));
    const r = pruefe(e, A, MARKT, MONAT);
    expect(haupt(r.entscheidung)).toBe('DARLEHEN_UEBER_BELEIHUNGSWERT');
    // sehr gute Bonität: das Darlehen darf über dem Beleihungswert liegen, die Überschreitung bleibt als Hinweis
    const top = pruefe(mitUeberschuss(e, A, eur(2_000)), A, MARKT, MONAT);
    expect(top.entscheidung.typ).toBe('ZUSAGE');
    if (top.entscheidung.typ === 'ZUSAGE')
      expect(top.entscheidung.gruende.map((x) => x.code)).toContain('DARLEHEN_UEBER_BELEIHUNGSWERT');
  });

  it('Reihenfolge der harten Mängel: Haushalt vor Puffer vor Eigenkapital vor Vollfinanzierung', () => {
    const e = mitUeberschuss(
      { ...gut(), darlehenWunschCent: eur(102_000), liquideCent: eur(5_000) },
      B,
      eur(-100),
    );
    const codes = (() => {
      const x = pruefe(e, B, MARKT, MONAT).entscheidung;
      return x.typ === 'ABSAGE' || x.typ === 'GEGENANGEBOT' ? x.gruende.map((g) => g.code) : [];
    })();
    expect(codes.slice(0, 3)).toEqual([
      'HAUSHALT_UNTERDECKUNG_STRESS',
      'KEIN_LIQUIDITAETSPUFFER',
      'EK_DECKT_NEBENKOSTEN_NICHT',
    ]);
  });

  it('S5: Kaufpreis über Marktwert ergibt höheren Sollzins und den Grund KAUFPREIS_UEBER_MARKTWERT', () => {
    const fair = pruefe(gut(), B, MARKT, MONAT).entscheidung;
    const teuer = pruefe(
      { ...gut(), liquideCent: eur(80_000), objekt: { ...gut().objekt, kaufpreisCent: eur(110_000) } },
      B,
      MARKT,
      MONAT,
    ).entscheidung;
    expect(fair.typ).toBe('ZUSAGE');
    expect(teuer.typ).toBe('ZUSAGE');
    if (fair.typ !== 'ZUSAGE' || teuer.typ !== 'ZUSAGE') return;
    expect(teuer.sollzinsBp).toBeGreaterThan(fair.sollzinsBp);
    expect(teuer.gruende.find((x) => x.code === 'KAUFPREIS_UEBER_MARKTWERT')?.zahlen).toEqual({
      kaufpreisCent: eur(110_000),
      marktwertCent: eur(100_000),
      differenzCent: eur(10_000),
    });
  });

  it('K12: gleicher Antrag, Profil B finanziert weniger als Profil A und verlangt Eigenkapital über den Nebenkosten', () => {
    const e = { ...gut(), person: { ...gut().person, nettoMonatCent: eur(20_000) } };
    const a = maxDarlehen(e, A, false);
    const b = maxDarlehen(e, B, false);
    expect(b).toBeLessThan(a);
    expect(b).toBeLessThanOrEqual((e.objekt.kaufpreisCent * (10_000 - B.werte.ekQuoteWunschBp)) / 10_000);
    // Profil A: Kaufpreis ist voll finanzierbar, die Kaufnebenkosten kommen aus dem Eigenkapital (kein Darlehen über dem Kaufpreis)
    expect(a).toBeLessThanOrEqual(e.objekt.kaufpreisCent);
  });
});

describe('pruefe: Invarianten', () => {
  const antrag = fc.record({
    kp: fc.integer({ min: 4_000_000, max: 40_000_000 }),
    anteil: fc.integer({ min: 3_000, max: 11_000 }),
    netto: fc.integer({ min: 100_000, max: 1_200_000 }),
    liquide: fc.integer({ min: 0, max: 40_000_000 }),
    rahmen: fc.integer({ min: 0, max: 1_000_000 }),
    nkm: fc.integer({ min: 0, max: 200_000 }),
    besch: fc.constantFrom('UNBEFRISTET', 'PROBEZEIT', 'BEFRISTET', 'SELBSTSTAENDIG') as fc.Arbitrary<
      AntragEingabe['person']['beschaeftigung']
    >,
    jahre: fc.integer({ min: 0, max: 8 }),
    schufa: fc.boolean(),
    vollMw: fc.integer({ min: 8_000, max: 12_000 }),
  });
  type Beispiel = typeof antrag extends fc.Arbitrary<infer T> ? T : never;
  const bauen = (x: Beispiel): AntragEingabe => {
    const e = gut();
    return {
      ...e,
      objekt: {
        ...e.objekt,
        kaufpreisCent: cents(x.kp),
        marktwertCent: cents(Math.floor((x.kp * x.vollMw) / 10_000)),
        nkmIstMonatCent: cents(x.nkm),
      },
      darlehenWunschCent: cents(Math.floor((x.kp * x.anteil) / 10_000)),
      liquideCent: cents(x.liquide),
      person: {
        ...e.person,
        nettoMonatCent: cents(x.netto),
        dispoRahmenCent: cents(x.rahmen),
        beschaeftigung: x.besch,
        jahreSelbststaendig: x.jahre,
        schufaNegativ: x.schufa,
      },
    };
  };

  it('INV-10: gleiche Eingabe, gleiche Entscheidung; jede Absage und jedes Gegenangebot nennt Grund und Zahl', () => {
    fc.assert(
      fc.property(antrag, fc.constantFrom(A, B), (x, b) => {
        const e = bauen(x);
        const r1 = pruefe(e, b, MARKT, MONAT).entscheidung;
        expect(pruefe(e, b, MARKT, MONAT).entscheidung).toEqual(r1);
        if (r1.typ === 'ABSAGE' || r1.typ === 'GEGENANGEBOT') {
          expect(r1.gruende.length).toBeGreaterThan(0);
          for (const g of r1.gruende.slice(0, 1)) expect(Object.keys(g.zahlen).length).toBeGreaterThan(0);
          expect(r1.gruende.every((g) => Object.keys(g.zahlen).length > 0)).toBe(true);
        }
      }),
    );
  });

  it('INV-11: Zusage hat Überschuss zum Stresszins ≥ 0; Gegenangebot ist selbst eine Zusage', () => {
    fc.assert(
      fc.property(antrag, fc.constantFrom(A, B), (x, b) => {
        const e = bauen(x);
        const r = pruefe(e, b, MARKT, MONAT);
        if (r.entscheidung.typ === 'ZUSAGE') expect(r.rechnung.ueberschuss.wert).toBeGreaterThanOrEqual(0);
        if (r.entscheidung.typ === 'GEGENANGEBOT') {
          const neu = pruefe({ ...e, darlehenWunschCent: r.entscheidung.maxDarlehenCent }, b, MARKT, MONAT);
          expect(neu.entscheidung.typ).toBe('ZUSAGE');
          expect(r.entscheidung.zusaetzlichesEkCent).toBe(
            e.darlehenWunschCent - r.entscheidung.maxDarlehenCent,
          );
        }
      }),
    );
  });

  it('INV-11: eine Kaufserie mit wachsendem Bestand endet nach endlich vielen Zusagen (S1)', () => {
    for (const b of [A, B]) {
      let e = {
        ...gut(),
        person: { ...gut().person, nettoMonatCent: eur(5_000) },
        liquideCent: eur(500_000),
      };
      let zusagen = 0;
      for (; zusagen < 200; zusagen++) {
        const d = b.profil === 'A' ? e.objekt.kaufpreisCent : cents(Math.floor(e.objekt.kaufpreisCent * 0.7));
        const r = pruefe({ ...e, darlehenWunschCent: d }, b, MARKT, MONAT).entscheidung;
        if (r.typ !== 'ZUSAGE') break;
        e = {
          ...e,
          bestand: [
            ...e.bestand,
            {
              nkmIstMonatCent: e.objekt.nkmIstMonatCent,
              kalteBkMonatCent: e.objekt.kalteBkMonatCent,
              kapitaldienstMonatCent: r.rateCent,
              nuKostenMonatCent: eur(60),
            },
          ],
        };
      }
      expect(zusagen, `Profil ${b.profil}`).toBeGreaterThan(0);
      expect(zusagen, `Profil ${b.profil}`).toBeLessThan(200);
    }
  });

  it('INV-14: keine Kombination aus Bonitätsmerkmalen überspringt PS3 bis PS6', () => {
    fc.assert(
      fc.property(antrag, fc.constantFrom(A, B), (x, b) => {
        const r = pruefe(bauen(x), b, MARKT, MONAT);
        if (r.entscheidung.typ !== 'ZUSAGE') return;
        for (const id of ['PS3', 'PS4', 'PS5', 'PS6'] as const) {
          expect(r.schritte.find((s) => s.id === id)?.ok, id).toBe(true);
        }
        expect(r.rechnung.liquideNachKauf.wert).toBeGreaterThanOrEqual(b.werte.minPufferCent);
      }),
    );
  });
});

describe('Hebel', () => {
  const absage = () =>
    mitUeberschuss(
      {
        ...gut(),
        darlehenWunschCent: eur(70_000),
        person: { ...gut().person, dispoRahmenCent: eur(5_000), kartenRahmenCent: eur(2_000) },
      },
      B,
      eur(-30),
    );

  it('jeder Hebel verbessert das Ergebnis wirklich; der Betrag ist der kleinste ganze Euro, der wirkt', () => {
    const e = absage();
    const vorher = pruefe(e, B, MARKT, MONAT);
    expect(vorher.entscheidung.typ).not.toBe('ZUSAGE');
    const liste = hebel(e, B, MARKT, MONAT);
    expect(liste.length).toBeGreaterThan(0);
    const arten = liste.map((h) => h.art);
    expect(new Set(arten).size).toBe(arten.length);
    for (const h of liste) {
      const mit: AntragEingabe =
        h.art === 'DARLEHEN_SENKEN'
          ? { ...e, darlehenWunschCent: cents(e.darlehenWunschCent - h.betragCent) }
          : h.art === 'DARLEHEN_ERHOEHEN'
            ? { ...e, darlehenWunschCent: cents(e.darlehenWunschCent + h.betragCent) }
            : h.art === 'EK_ERHOEHEN'
              ? { ...e, liquideCent: cents(e.liquideCent + h.betragCent) }
              : h.art === 'KAUFPREIS_SENKEN'
                ? {
                    ...e,
                    objekt: { ...e.objekt, kaufpreisCent: cents(e.objekt.kaufpreisCent - h.betragCent) },
                  }
                : { ...e, person: { ...e.person, dispoRahmenCent: cents(0), kartenRahmenCent: cents(0) } };
      const neu = pruefe(mit, B, MARKT, MONAT);
      expect(neu.entscheidung.typ, h.art).toBe(h.wirkung.ergebnisNeu);
      expect(h.wirkung.ergebnisNeu).not.toBe(vorher.entscheidung.typ);
      expect(h.wirkung.ueberschussDeltaCent).toBe(
        neu.rechnung.ueberschuss.wert - vorher.rechnung.ueberschuss.wert,
      );
      expect(h.betragCent % 100).toBe(0);
      if (h.art !== 'RAHMEN_KUENDIGEN' && h.betragCent > 100) {
        // ein Euro weniger wirkt nicht mehr bis zum gleichen Ergebnis
        const weniger: AntragEingabe =
          h.art === 'DARLEHEN_SENKEN'
            ? { ...e, darlehenWunschCent: cents(e.darlehenWunschCent - h.betragCent + 100) }
            : h.art === 'DARLEHEN_ERHOEHEN'
              ? { ...e, darlehenWunschCent: cents(e.darlehenWunschCent + h.betragCent - 100) }
              : h.art === 'EK_ERHOEHEN'
                ? { ...e, liquideCent: cents(e.liquideCent + h.betragCent - 100) }
                : {
                    ...e,
                    objekt: {
                      ...e.objekt,
                      kaufpreisCent: cents(e.objekt.kaufpreisCent - h.betragCent + 100),
                    },
                  };
        const g = pruefe(weniger, B, MARKT, MONAT).entscheidung.typ;
        const guete = { RUECKFRAGE: 0, ABSAGE: 1, GEGENANGEBOT: 2, ZUSAGE: 3 } as const;
        expect(guete[g]).toBeLessThan(guete[h.wirkung.ergebnisNeu]);
      }
    }
  });

  it('ohne wirksamen Hebel (SCHUFA) bleibt die Liste leer; bei Zusage und Rückfrage ebenfalls', () => {
    expect(hebel({ ...gut(), person: { ...gut().person, schufaNegativ: true } }, B, MARKT, MONAT)).toEqual(
      [],
    );
    expect(hebel(gut(), B, MARKT, MONAT)).toEqual([]);
    expect(hebel({ ...gut(), unterlagen: [] }, B, MARKT, MONAT)).toEqual([]);
  });

  it('Rahmen kündigen hilft nur, wenn die Belastung durch den Rahmen den Ausschlag gibt', () => {
    const e = absage();
    const rahmen = hebel(e, B, MARKT, MONAT).find((h) => h.art === 'RAHMEN_KUENDIGEN');
    if (rahmen) expect(rahmen.betragCent).toBe(eur(7_000));
    const ohneRahmen = hebel(
      { ...e, person: { ...e.person, dispoRahmenCent: cents(0), kartenRahmenCent: cents(0) } },
      B,
      MARKT,
      MONAT,
    );
    expect(ohneRahmen.find((h) => h.art === 'RAHMEN_KUENDIGEN')).toBeUndefined();
  });
});
