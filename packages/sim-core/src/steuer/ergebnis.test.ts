import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { eur } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import {
  afaBasisVon,
  afaBasisZu,
  ergebnisErklaerung,
  ergebnisJahr,
  ergebnisKennzahlen,
  ergebnisObjektJahr,
  summeVv,
} from './ergebnis.ts';
import { steuerwirkung } from './tarif.ts';
import { buchung as b, muss, quelle } from './testhelfer.ts';

const JAN = monthIndex(2027, 1);

/** Der Golden-Fall T11 über ein konstruiertes Hauptbuch: Miete 6.000, Kosten 1.500, Zins 2.000, Tilgung 2.000, Rücklage 500. */
function goldenBuch() {
  return [
    b('MIETE_KALT', 6_000, monthIndex(2027, 6)),
    b('HAUSGELD_NICHT_UMLAGEF', -1_500, monthIndex(2027, 7)),
    b('ZINS_DARLEHEN', -2_000, monthIndex(2027, 8)),
    b('TILGUNG', -2_000, monthIndex(2027, 9)),
    b('HAUSGELD_RUECKLAGE_ZUFUEHRUNG', -500, monthIndex(2027, 10)),
  ];
}

describe('Ergebnis aus Vermietung aus dem Hauptbuch', () => {
  // Gebäude 100.000 (kein Boden bei 0 %: Referenz 20 % von 125.000), Satz 2 % → AfA 2.000 bei Wechsel im Januar.
  const objekt = { kaufpreisEuro: 125_000, nlw: JAN, baujahr: 1_990 };

  it('Golden T11: Ergebnis 500, Steuer 210, Cashflow nach Steuern 290', () => {
    const s = quelle(goldenBuch(), [objekt]);
    const e = ergebnisObjektJahr(s, 'O1', 2027);
    expect(e?.afaCent).toBe(eur(2_000));
    expect(e?.einnahmenCent).toBe(eur(6_000));
    expect(e?.werbungskostenCent).toBe(eur(3_500));
    expect(e?.ergebnisCent).toBe(eur(500));
    expect(e?.tilgungCent).toBe(eur(2_000));
    expect(e?.ruecklageCent).toBe(eur(500));
    const w = steuerwirkung(
      0 as never,
      summeVv(ergebnisJahr(s, 2027)),
      'DE-2026',
      'A_GRENZSTEUERSATZ',
      4_200 as never,
    );
    expect(w.wirkungCent).toBe(eur(210));
    // Cashflow vor Steuern = Miete − Kosten − Zins − Tilgung − Rücklage = 0; die Rücklage steht im Spielzug-Cashflow, nicht im Ergebnis.
    const cfVorSteuern = eur(6_000 - 1_500 - 2_000 - 2_000);
    expect(cfVorSteuern - w.wirkungCent).toBe(eur(290));
  });

  it('Tilgung nie, Rücklagenzuführung nie sofort: ihre Summe fehlt im Ergebnis', () => {
    const ohne = ergebnisObjektJahr(quelle(goldenBuch().slice(0, 3), [objekt]), 'O1', 2027);
    const mit = ergebnisObjektJahr(quelle(goldenBuch(), [objekt]), 'O1', 2027);
    expect(mit?.ergebnisCent).toBe(ohne?.ergebnisCent);
    expect(mit?.werbungskostenCent).toBe(ohne?.werbungskostenCent);
  });

  it('Zufluss und Abfluss zählen nach dem Buchungsmonat, nicht nach dem Zeitraum', () => {
    const s = quelle(
      [
        b('MIETE_KALT', 1_000, monthIndex(2026, 12)),
        b('MIETE_KALT', 1_000, monthIndex(2027, 1)),
        // Nachzahlung der Nebenkostenabrechnung für 2026 fließt 2027 zu und zählt 2027.
        b('NKA_SALDO', 300, monthIndex(2027, 3)),
        b('NKA_SALDO', -100, monthIndex(2027, 4)),
      ],
      [objekt],
    );
    expect(ergebnisObjektJahr(s, 'O1', 2027)?.einnahmenCent).toBe(eur(1_200));
    expect(ergebnisObjektJahr(s, 'O1', 2026)?.einnahmenCent).toBe(eur(1_000));
  });

  it('die Kaution ist nie Einnahme (INV-24): sie steht nicht im Hauptbuch', () => {
    const s = quelle([b('MIETE_KALT', 500, JAN)], [objekt]);
    expect(ergebnisObjektJahr(s, 'O1', 2027)?.einnahmenCent).toBe(eur(500));
  });

  it('Kaufpreis, Darlehen, Gehalt und Lebenshaltung berühren das Ergebnis nicht', () => {
    const s = quelle(
      [
        b('KAUFPREIS', -125_000, JAN),
        b('GREST', -6_000, JAN),
        b('DARLEHEN_AUSZAHLUNG', 100_000, JAN),
        b('GEHALT', 3_000, JAN),
        b('LEBENSHALTUNG', -2_000, JAN),
        b('EST_BESCHEID', -400, JAN),
      ],
      [objekt],
    );
    const e = ergebnisObjektJahr(s, 'O1', 2027);
    expect(e?.einnahmenCent).toBe(0);
    expect(e?.werbungskostenCent).toBe(0);
    expect(e?.ergebnisCent).toBe(-muss(e).afaCent);
  });

  it('Guthaben der Hausgeldabrechnung mindert die Werbungskosten, Versicherungsleistung zählt als Einnahme', () => {
    const s = quelle(
      [
        b('HAUSGELD_UMLAGEF', -1_000, JAN),
        b('HAUSGELD_SPITZE', 200, monthIndex(2027, 5)),
        b('VERSICHERUNG_LEISTUNG', 400, monthIndex(2027, 6)),
      ],
      [objekt],
    );
    const e = ergebnisObjektJahr(s, 'O1', 2027);
    expect(e?.werbungskostenCent).toBe(eur(800));
    expect(e?.einnahmenCent).toBe(eur(400));
  });

  it('Erwerbsjahr: AfA monatsgenau ab Nutzen-Lasten-Wechsel', () => {
    const s = quelle([], [{ ...objekt, nlw: monthIndex(2027, 4) }]);
    // 100.000 Gebäude × 2 % × 9/12 (April bis Dezember)
    expect(ergebnisObjektJahr(s, 'O1', 2027)?.afaCent).toBe(eur(1_500));
    expect(ergebnisObjektJahr(s, 'O1', 2026)).toBeDefined();
    expect(ergebnisJahr(s, 2026)).toEqual([]);
  });

  it('Property INV-04: das Ergebnis ändert sich nur mit dem Hauptbuch (Reihenfolge, fremde Objekte und Saldo sind egal)', () => {
    const art = fc.constantFrom(
      'MIETE_KALT',
      'ZINS_DARLEHEN',
      'HAUSGELD_UMLAGEF',
      'TILGUNG',
      'GRUNDSTEUER',
      'NKA_SALDO',
    );
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            a: art,
            e: fc.integer({ min: -2_000, max: 2_000 }),
            m: fc.integer({ min: 1, max: 12 }),
          }),
          {
            maxLength: 12,
          },
        ),
        (liste) => {
          const buchungen = liste.map((x) => b(x.a, x.e, monthIndex(2027, x.m)));
          const a = ergebnisObjektJahr(quelle(buchungen, [objekt]), 'O1', 2027);
          const umgekehrt = ergebnisObjektJahr(quelle([...buchungen].reverse(), [objekt]), 'O1', 2027);
          const mitFremden = ergebnisObjektJahr(
            quelle([...buchungen, b('MIETE_KALT', 999, JAN, 'O2')], [objekt, { id: 'O2' }]),
            'O1',
            2027,
          );
          expect(umgekehrt).toEqual(a);
          expect(mitFremden).toEqual(a);
          // Ergebnis = Einnahmen − Werbungskosten − AfA
          expect(a?.ergebnisCent).toBe(
            (a?.einnahmenCent ?? 0) - (a?.werbungskostenCent ?? 0) - (a?.afaCent ?? 0),
          );
        },
      ),
    );
  });

  it('Erklärung nennt Einnahmen, Werbungskosten und AfA und rechnet nach', () => {
    const s = quelle(goldenBuch(), [objekt]);
    const e = ergebnisObjektJahr(s, 'O1', 2027);
    const k = ergebnisErklaerung(s, muss(e), 2027);
    expect(k.wert).toBe(eur(500));
    expect(k.vereinfachungen).toContain('VEREINFACHUNG_OHNE_UST');
    expect(k.vereinfachungen).toContain('VEREINFACHUNG_RUECKLAGE');
  });

  it('die AfA-Basis kommt aus der Aufteilung; die Vertragsaufteilung ersetzt die Referenz', () => {
    const s = quelle([], [objekt]);
    expect(afaBasisVon(s, 'O1', JAN)?.quelleAufteilung).toBe('REFERENZ');
    expect(afaBasisVon(s, 'O1', JAN)?.gebaeudeAkCent).toBe(eur(100_000));
    s.steuer.objekte.O1 = { bodenanteilBp: 1_000, gesetztMonat: JAN };
    expect(afaBasisVon(s, 'O1', JAN)?.quelleAufteilung).toBe('VERTRAG');
    expect(afaBasisVon(s, 'O1', JAN)?.gebaeudeAkCent).toBe(eur(112_500));
  });

  it('die Erklärung nimmt den Wissensstand des Ergebnisses: spätere Überschreitung der 15-%-Grenze, gleiche AfA', () => {
    // Gebäude 200.000, Schwelle 30.000: 40.000 Erhaltung im Mai 2028 überschreiten im Folgejahr rückwirkend das Jahr 2027.
    const bau = { kaufpreisEuro: 250_000, nlw: monthIndex(2027, 1), baujahr: 1_990 };
    const s = quelle(
      [b('INSTANDHALTUNG', -20_000, monthIndex(2027, 5)), b('INSTANDHALTUNG', -20_000, monthIndex(2028, 2))],
      [bau],
    );
    const spaeter = monthIndex(2028, 2);
    const e = muss(ergebnisObjektJahr(s, 'O1', 2027, spaeter));
    const alt = muss(ergebnisObjektJahr(s, 'O1', 2027));
    expect(e.afaCent).toBeGreaterThan(alt.afaCent);
    const k = ergebnisKennzahlen(s, e, 2027, [spaeter]);
    expect(muss(k['steuer.ergebnisVv']).wert).toBe(e.ergebnisCent);
    expect(muss(k['steuer.afa']).wert).toBe(e.afaCent);
    // Ohne Hinweis auf das spätere Wissen bleibt die Erklärung beim Jahresende (Rückfall).
    expect(afaBasisZu(s, e, 2027)?.tranchen).toEqual([]);
    expect(afaBasisZu(s, e, 2027, [spaeter])?.tranchen.length).toBeGreaterThan(0);
  });
});
