import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { eur } from '../kern/geld.ts';
import { monthIndex, plusMonate } from '../kern/kalender.ts';
import { afaBasisVon, ergebnisObjektJahr } from './ergebnis.ts';
import { fenster15Stand } from './fenster15.ts';
import { buchung as b, muss, quelle } from './testhelfer.ts';

const NLW = monthIndex(2026, 3);
const ENDE = monthIndex(2029, 2);
// 250.000 Kaufpreis, 20 % Boden (Referenz): Gebäude 200.000, Schwelle 15 % = 30.000.
const objekt = { kaufpreisEuro: 250_000, nlw: NLW, baujahr: 1_990 };

function stand(buchungen: ReturnType<typeof b>[], bis = monthIndex(2030, 1)) {
  const s = quelle(buchungen, [objekt]);
  return { s, f: muss(fenster15Stand(s, 'O1', bis)) };
}

describe('15-%-Grenze (Golden aus 02 §2.13)', () => {
  it('200.000 Euro Gebäude-AK ergeben die Schwelle 30.000 Euro', () => {
    const { f } = stand([]);
    expect(f.gebaeudeAkCent).toBe(eur(200_000));
    expect(f.schwelleCent).toBe(eur(30_000));
    expect(f.verbrauchtCent).toBe(0);
    expect(f.restCent).toBe(eur(30_000));
  });

  it('30.000 Euro bleiben Erhaltung, 30.001 Euro überschreiten', () => {
    const genau = stand([b('INSTANDHALTUNG', -30_000, monthIndex(2026, 6))]).f;
    expect(genau.ueberschritten).toBe(false);
    expect(genau.restCent).toBe(0);
    const drueber = stand([b('INSTANDHALTUNG', -30_001, monthIndex(2026, 6))]).f;
    expect(drueber.ueberschritten).toBe(true);
    expect(drueber.ueberschrittenMonat).toBe(monthIndex(2026, 6));
  });

  it('das Fenster sind 36 Monate ab dem Nutzen-Lasten-Wechsel, der Wechselmonat ist der erste', () => {
    const { f } = stand([]);
    expect(f.start).toBe(NLW);
    expect(f.ende).toBe(ENDE);
    expect(f.ende - f.start + 1).toBe(36);
    expect(f.geschlossen).toBe(true);
    expect(stand([], ENDE).f.geschlossen).toBe(false);
    expect(stand([], plusMonate(ENDE, 1)).f.geschlossen).toBe(true);
  });

  it('Aufwand vor dem Wechsel und nach dem Fenster zählt nicht', () => {
    const { f } = stand([
      // Zeitlich geordnet wie jedes Journal (Invariante `journal-monate-aufsteigend`).
      b('MODERNISIERUNG', -40_000, monthIndex(2026, 2)),
      b('MODERNISIERUNG', -10_000, NLW),
      b('MODERNISIERUNG', -10_000, ENDE),
      b('MODERNISIERUNG', -40_000, monthIndex(2029, 3)),
    ]);
    expect(f.verbrauchtCent).toBe(eur(20_000));
    expect(f.ueberschritten).toBe(false);
  });

  it('nur Instandsetzung und Modernisierung zählen; Förderung mindert, Hausgeld und Zinsen zählen nicht', () => {
    const { f } = stand([
      b('INSTANDHALTUNG', -10_000, monthIndex(2026, 5)),
      b('MODERNISIERUNG', -20_000, monthIndex(2026, 6)),
      b('FOERDERZUSCHUSS', 8_000, monthIndex(2026, 7)),
      b('HAUSGELD_UMLAGEF', -50_000, monthIndex(2026, 8)),
      b('ZINS_DARLEHEN', -50_000, monthIndex(2026, 8)),
    ]);
    expect(f.verbrauchtCent).toBe(eur(22_000));
    expect(f.anteilBp).toBe(7_333);
  });

  it('der Stand gilt bis zum betrachteten Monat (Wissen von damals)', () => {
    const s = quelle(
      [b('INSTANDHALTUNG', -20_000, monthIndex(2026, 5)), b('INSTANDHALTUNG', -20_000, monthIndex(2027, 5))],
      [objekt],
    );
    expect(fenster15Stand(s, 'O1', monthIndex(2026, 12))?.ueberschritten).toBe(false);
    expect(fenster15Stand(s, 'O1', monthIndex(2027, 5))?.ueberschritten).toBe(true);
  });

  it('Anti-Exploit als Property: eine Summe in beliebig viele Rechnungen aufteilen ändert das Ergebnis nicht', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1_000, max: 60_000 }),
        fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 1, maxLength: 8 }),
        (summeEuro, gewichte) => {
          const gesamt = gewichte.reduce((x, y) => x + y, 0);
          const teile = gewichte.map((g) => Math.floor((summeEuro * g) / gesamt));
          teile[0] = (teile[0] ?? 0) + (summeEuro - teile.reduce((x, y) => x + y, 0));
          const einzeln = stand([b('INSTANDHALTUNG', -summeEuro, monthIndex(2026, 8))]).f;
          const geteilt = stand(
            teile.map((t, i) => b('INSTANDHALTUNG', -t, monthIndex(2026, 4 + (i % 6)))),
          ).f;
          expect(geteilt.verbrauchtCent).toBe(einzeln.verbrauchtCent);
          expect(geteilt.ueberschritten).toBe(einzeln.ueberschritten);
        },
      ),
    );
  });
});

describe('Überschreitung: Umbuchung in die AfA und rückwirkende Neurechnung', () => {
  const buchungen = [
    b('MIETE_KALT', 12_000, monthIndex(2026, 12)),
    b('INSTANDHALTUNG', -20_000, monthIndex(2026, 6)),
    b('INSTANDHALTUNG', -15_000, monthIndex(2027, 4)),
  ];

  it('vor der Überschreitung ist das Jahr 2026 sofort abzugsfähig, danach rückwirkend Herstellungskosten', () => {
    const s = quelle(buchungen, [objekt]);
    const frueh = muss(ergebnisObjektJahr(s, 'O1', 2026, monthIndex(2026, 12)));
    expect(frueh.erhaltungCent).toBe(eur(20_000));
    expect(frueh.herstellungCent).toBe(0);
    const spaet = muss(ergebnisObjektJahr(s, 'O1', 2026, monthIndex(2027, 4)));
    expect(spaet.erhaltungCent).toBe(0);
    expect(spaet.herstellungCent).toBe(eur(20_000));
    expect(spaet.werbungskostenCent).toBe(0);
    // Zehn Monate AfA auf 200.000 (2 %) plus 20.000 ab Juni (7 Monate).
    expect(spaet.afaCent).toBe(frueh.afaCent + Math.round((eur(20_000) * 200 * 7) / 120_000));
    expect(spaet.ergebnisCent).toBeGreaterThan(frueh.ergebnisCent);
  });

  it('Herstellungskosten gehen in die Bemessungsgrundlage', () => {
    const s = quelle(buchungen, [objekt]);
    const basis = muss(afaBasisVon(s, 'O1', monthIndex(2027, 6)));
    expect(basis.tranchen).toEqual([
      { monat: monthIndex(2026, 6), betragCent: eur(20_000) },
      { monat: monthIndex(2027, 4), betragCent: eur(15_000) },
    ]);
    expect(muss(afaBasisVon(s, 'O1', monthIndex(2026, 12))).tranchen).toEqual([]);
  });
});
