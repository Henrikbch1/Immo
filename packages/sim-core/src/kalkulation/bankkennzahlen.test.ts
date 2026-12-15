import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bankAnsatz, profilMitte } from '../bank/profile.ts';
import { cents, eur } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import {
  type AntragEingabe,
  type BankAnsatz,
  bankrechnung,
  beleihungswert,
  pauschaleFuer,
} from './bankkennzahlen.ts';
import { werteHerleitungAus } from './kennzahl.ts';

const BASIS: AntragEingabe = {
  objekt: {
    kaufpreisCent: eur(150_000),
    marktwertCent: eur(150_000),
    bundesland: 'HB',
    nkmIstMonatCent: eur(600),
    kalteBkMonatCent: eur(100),
    mietvertragVorhanden: true,
    maklerSatzBp: null,
  },
  darlehenWunschCent: eur(100_000),
  zinsbindungJahre: 10,
  anfTilgungBp: 200 as never,
  ekEinsatzCent: eur(60_000),
  person: {
    nettoMonatCent: eur(3_100),
    beschaeftigung: 'UNBEFRISTET',
    personen: 1,
    wohnkostenMonatCent: eur(800),
    lebenshaltungIstMonatCent: eur(1_550),
    ratenMonatCent: cents(0),
    dispoRahmenCent: eur(5_000),
    kartenRahmenCent: eur(2_000),
    schufaNegativ: false,
  },
  liquideCent: eur(80_000),
  bestand: [],
  unterlagen: [],
};

const A = bankAnsatz(profilMitte('A'), 1, 'A');
const B = bankAnsatz(profilMitte('B'), 1, 'B');
/** Ansatz ohne Haushaltsposten: nur Miete und Stress zählen. */
const NUR_MIETE = (b: BankAnsatz): BankAnsatz => ({
  ...b,
  lebenshaltungPauschaleCent: cents(0),
  rahmenBelastungBp: 0 as never,
});
const OHNE_PERSON: AntragEingabe['person'] = {
  ...BASIS.person,
  nettoMonatCent: cents(0),
  wohnkostenMonatCent: cents(0),
  lebenshaltungIstMonatCent: cents(0),
  dispoRahmenCent: cents(0),
  kartenRahmenCent: cents(0),
};

describe('K31 Beleihungswert', () => {
  it('Golden: Marktwert 189.000 € bei Faktor 0,90 ergibt 170.100 € (03 Zeile 774)', () => {
    const k = beleihungswert(eur(189_000), { bwFaktorBp: 9_000 as never });
    expect(k.wert).toBe(eur(170_100));
    expect(k.herleitung).toHaveLength(2);
  });

  it('Profil B mit Registry-Wert 0,90 gibt dasselbe', () => {
    expect(profilMitte('B').bwFaktorBp).toBe(9_000);
    expect(bankrechnung(BASIS, bankAnsatz(profilMitte('B'), 1, 'B')).beleihungswert.wert).toBe(eur(135_000));
  });
});

describe('K34 Mindestrendite (research/10 Zeile 567, T9)', () => {
  it('Golden: Profil A, Darlehen = Kaufpreis, nur Miete: Überschuss 0 ± 1 € bei 10,67 % Bruttomietrendite', () => {
    // Jahresbruttokaltmiete = Kaufpreis × 8 % ÷ 75 %: 75.000 € × 10,6667 % = 8.000 € = 666,67 € je Monat (Nettokalt + kalte BK).
    const e: AntragEingabe = {
      ...BASIS,
      objekt: {
        ...BASIS.objekt,
        kaufpreisCent: eur(75_000),
        marktwertCent: eur(75_000),
        nkmIstMonatCent: eur(566.67),
        kalteBkMonatCent: eur(100),
      },
      darlehenWunschCent: eur(75_000),
      person: OHNE_PERSON,
      ekEinsatzCent: cents(0),
    };
    const r = bankrechnung(e, NUR_MIETE(A));
    expect(Math.abs(r.ueberschuss.wert)).toBeLessThanOrEqual(eur(1));
  });
});

describe('Bankrechnung', () => {
  it('Z19: mit Erwerbsmonat rechnet die Bank die Grunderwerbsteuer zum damaligen Satz (HB 2013: 4,5 % statt 5,5 %)', () => {
    const heute = bankrechnung(BASIS, B).knk.wert;
    const damals = bankrechnung({ ...BASIS, objekt: { ...BASIS.objekt, grestMonat: monthIndex(2013, 6) } }, B)
      .knk.wert;
    expect(heute - damals).toBe(eur(1_500));
  });

  it('jede Zahl hat eine Herleitung, die zum Wert führt (explain)', () => {
    const r = bankrechnung(BASIS, B);
    const { zwischen, ...haupt } = r;
    for (const [name, k] of Object.entries({ ...haupt, ...zwischen })) {
      expect(k.herleitung.length, name).toBeGreaterThan(0);
      expect(werteHerleitungAus(k.rechenart, k.herleitung, k.einheit, k.rundung), name).toBe(k.wert);
    }
  });

  it('Einheit und Zeitbezug: Haushaltsgrößen je Monat, Beleihungswert und Liquidität einmalig', () => {
    const r = bankrechnung(BASIS, B);
    for (const k of [r.einnahmen, r.ausgaben, r.kapitaldienstStress, r.ueberschuss, r.anrechenbareMiete]) {
      expect(k.zeitbezug).toBe('MONAT');
      expect(k.einheit).toBe('EUR');
    }
    for (const k of [r.beleihungswert, r.knk, r.liquideNachKauf, r.haushaltsMax]) {
      expect(k.zeitbezug).toBe('EINMALIG');
    }
    expect(r.beleihungsauslauf.einheit).toBe('BP');
    expect(r.zwischen['bank.stressJahr']?.zeitbezug).toBe('JAHR');
  });

  it('Überschuss und Liquidität: einfache Nachrechnung', () => {
    const r = bankrechnung(BASIS, B);
    // Miete (Netto 600 € × 70 %) = 420 €; Einnahmen 3.100 + 420; Ausgaben 800 + 1.550 + 245 (Rahmen 7.000 € × 3,5 %)
    expect(r.anrechenbareMiete.wert).toBe(eur(420));
    expect(r.einnahmen.wert).toBe(eur(3_520));
    expect(r.ausgaben.wert).toBe(eur(800 + 1_550 + 245));
    // Stress 5,5 % auf 100.000 € ÷ 12 = 458,33 €
    expect(r.kapitaldienstStress.wert).toBe(eur(458.33));
    expect(r.ueberschuss.wert).toBe(eur(3_520 - 2_595 - 458.33));
    expect(r.liquideNachKauf.wert).toBe(eur(20_000));
  });

  it('Lebenshaltung: Pauschale und Ist, das Größere zählt', () => {
    const ist = bankrechnung(BASIS, B).ausgaben.wert;
    const klein = bankrechnung(
      { ...BASIS, person: { ...BASIS.person, lebenshaltungIstMonatCent: eur(500) } },
      B,
    ).ausgaben.wert;
    expect(ist - klein).toBe(eur(1_550 - 1_100));
  });

  it('ohne Mietvertrag gilt die Anrechnung ohne Vertrag (Annahme: 0)', () => {
    const r = bankrechnung({ ...BASIS, objekt: { ...BASIS.objekt, mietvertragVorhanden: false } }, B);
    expect(r.anrechenbareMiete.wert).toBe(0);
    const mitAnrechnung = bankrechnung(
      { ...BASIS, objekt: { ...BASIS.objekt, mietvertragVorhanden: false } },
      { ...B, mietAnrechnungOhneVertragBp: 4_000 as never },
    );
    expect(mitAnrechnung.anrechenbareMiete.wert).toBe(eur(240));
  });

  it('Profil A rechnet mit Bruttokaltmiete, Profil B mit Nettokaltmiete', () => {
    expect(bankrechnung(BASIS, A).anrechenbareMiete.wert).toBe(eur(525)); // (600 + 100) × 75 %
    expect(bankrechnung(BASIS, B).anrechenbareMiete.wert).toBe(eur(420)); // 600 × 70 %
  });

  it('Bestand: Mieten angerechnet, Kapitaldienst und nicht umlagefähige Kosten als Ausgabe', () => {
    const o = {
      nkmIstMonatCent: eur(500),
      kalteBkMonatCent: eur(80),
      kapitaldienstMonatCent: eur(300),
      nuKostenMonatCent: eur(60),
    };
    const ohne = bankrechnung(BASIS, B);
    const mit = bankrechnung({ ...BASIS, bestand: [o] }, B);
    expect(mit.einnahmen.wert - ohne.einnahmen.wert).toBe(eur(350)); // 500 × 70 %
    expect(mit.ausgaben.wert - ohne.ausgaben.wert).toBe(eur(360));
  });

  it('Stressmodus mit Tilgung rechnet zum Stresszins plus Anfangstilgung', () => {
    const nur = bankrechnung(BASIS, B).kapitaldienstStress.wert;
    const plus = bankrechnung(BASIS, { ...B, stressModus: 'STRESSZINS_PLUS_TILGUNG' }).kapitaldienstStress
      .wert;
    expect(plus - nur).toBe(eur(166.67)); // 2 % auf 100.000 € ÷ 12
  });

  it('Property: Überschuss fällt streng mit dem Darlehen', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1_000_000, max: 40_000_000 }),
        fc.integer({ min: 100_000, max: 5_000_000 }),
        (d, mehr) => {
          const a = bankrechnung({ ...BASIS, darlehenWunschCent: cents(d) }, B).ueberschuss.wert;
          const b = bankrechnung({ ...BASIS, darlehenWunschCent: cents(d + mehr) }, B).ueberschuss.wert;
          expect(b).toBeLessThan(a);
        },
      ),
    );
  });

  it('Property: Darlehen = haushaltsMax ergibt Überschuss 0 bis 1 € (nie darunter, nie weit darüber)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 150_000, max: 900_000 }),
        fc.integer({ min: 0, max: 200_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        (netto, nkm, wohn) => {
          const e: AntragEingabe = {
            ...BASIS,
            person: { ...BASIS.person, nettoMonatCent: cents(netto), wohnkostenMonatCent: cents(wohn) },
            objekt: { ...BASIS.objekt, nkmIstMonatCent: cents(nkm) },
          };
          const basis = bankrechnung(e, B);
          const max = basis.haushaltsMax.wert;
          const r = bankrechnung({ ...e, darlehenWunschCent: cents(max) }, B);
          if ((basis.zwischen['bank.freiVorKapitaldienst']?.wert ?? 0) < 0) {
            // Schon die laufenden Ausgaben übersteigen die Einnahmen: kein Darlehen trägt.
            expect(max).toBe(0);
            return;
          }
          expect(r.ueberschuss.wert).toBeGreaterThanOrEqual(0);
          // Abrundung auf volle Euro kostet höchstens Stresssatz × 1 € ÷ 12 Cent
          expect(r.ueberschuss.wert).toBeLessThanOrEqual(eur(1));
        },
      ),
    );
  });

  it('Pauschale: 1, 2, 3 (Mittel), 4 und mehr Personen', () => {
    const [p1, p2, p4] = [cents(110_000), cents(170_000), cents(220_000)];
    expect([1, 2, 3, 4, 6].map((n) => pauschaleFuer(n, p1, p2, p4))).toEqual([
      110_000, 170_000, 195_000, 220_000, 220_000,
    ]);
  });

  it('deterministisch: gleiche Eingabe, gleiches Ergebnis', () => {
    expect(pruefsumme(bankrechnung(BASIS, B))).toBe(pruefsumme(bankrechnung(BASIS, B)));
  });
});
