/**
 * INV-38 (Sprint ZF): Prüfen lohnt sich im Mittel. Wer einen Mangel vor dem Kauf belegt, holt über den Preis mehr herein, als
 * die Prüfung kostet; wer nicht prüft, zahlt den vollen Preis und später die Rechnung. Der Test vergleicht beides über viele
 * Angebote einer Region: je Prüfschritt und für die ganze Prüfung.
 */
import { describe, expect, it } from 'vitest';
import { erzeugeAngebote } from '../angebote/logik.ts';
import type { Angebot } from '../angebote/typen.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { regionStart } from '../region/logik.ts';
import { regionParameter } from '../region/parameter.ts';
import { bremen, SEED } from '../testhelfer/bestand.ts';
import { aufdecken, pruefEinheiten, pruefKosten } from './aufdeckung.ts';
import { akquiseParameter } from './parameter.ts';
import type { AngebotsWissen, Deal, PruefArt } from './typen.ts';
import { befundHebelCent, verkaeuferAntwort, wirksamerReservationspreis } from './verkaeufer.ts';

const P = akquiseParameter();

function angebote(n: number): Angebot[] {
  const statisch = bremen();
  const region = { ...regionStart(statisch, regionParameter()), phase: 'ERHOLUNG' as const };
  const alle: Angebot[] = [];
  for (let m = 322 as MonthIndex; alle.length < n; m = plusMonate(m, 1))
    alle.push(
      ...erzeugeAngebote({ monat: m, statisch, region, rng: (name, ...k) => strom(SEED, name, ...k) }),
    );
  return alle.filter((a) => a.objektart === 'ETW');
}

function befunde(a: Angebot, arten: readonly PruefArt[]): AngebotsWissen['befunde'] {
  return Object.assign(
    {},
    ...arten.map((art) => aufdecken(a, art, 322 as MonthIndex, strom(SEED, 'INSPECTION', a.id, art)).befunde),
  );
}

describe('INV-38: Prüfen lohnt sich im Mittel', () => {
  const liste = angebote(3_000);
  const kosten = (a: Angebot, arten: readonly PruefArt[]) =>
    // Ohne Makler gerechnet: Die Unterlagen kosten dann am meisten.
    arten.reduce((s, art) => s + pruefKosten(art, P, pruefEinheiten(a), false), 0);
  const mittel = (f: (a: Angebot) => number) => liste.reduce((s, a) => s + f(a), 0) / liste.length;

  it.each([['UNTERLAGEN'], ['GUTACHTER']] as const)(
    '%s bringt mehr Nachlass, als der Schritt kostet',
    (art) => {
      const nachlass = mittel((a) => befundHebelCent(befunde(a, [art]), P));
      expect(nachlass).toBeGreaterThan(mittel((a) => kosten(a, [art])));
    },
  );

  it('mit Prüfung bleibt dir nach Mängeln und Prüfkosten im Mittel mehr als ohne', () => {
    const alle: PruefArt[] = ['BESICHTIGUNG', 'UNTERLAGEN', 'GUTACHTER'];
    const schaden = (a: Angebot) => a.wahr.maengel.reduce((s, m) => s + m.kostenCent, 0);
    const blind = mittel((a) => -schaden(a));
    const geprueft = mittel((a) => befundHebelCent(befunde(a, alle), P) - schaden(a) - kosten(a, alle));
    expect(geprueft).toBeGreaterThan(blind * 0.75);
    expect(blind).toBeLessThan(0);
  });
});

describe('Belegte Mängel in der Verhandlung (ZF)', () => {
  const deal = { id: 'D1', gebote: [], verdeckt: { reservationCent: cents(9_000_000) } } as unknown as Deal;
  const wurf = { zahl: () => 0, ganz: () => 0 };

  it('nur Belege zählen: ohne Befund kein Hebel, mit Befund der Anteil der Kosten', () => {
    expect(befundHebelCent(undefined, P)).toBe(0);
    expect(befundHebelCent({}, P)).toBe(0);
    expect(befundHebelCent({ FEUCHTE: cents(1_000_000), BAULAST: cents(500_000) }, P)).toBe(
      (1_500_000 * P.befundAnteilBp) / 10_000,
    );
  });

  it('der Hebel senkt Reservationspreis und Annahmeschwelle, nie unter null', () => {
    const hebel = 1_000_000;
    const forderung = cents(10_000_000);
    const gesenkt = cents(forderung - hebel);
    expect(wirksamerReservationspreis(deal, gesenkt, hebel)).toBe(8_000_000);
    expect(wirksamerReservationspreis(deal, cents(0), 20_000_000)).toBe(0);
    const gebot = { preisCent: gesenkt };
    expect(verkaeuferAntwort(deal, gebot, gesenkt, wurf, P, hebel)).toBe('ANGENOMMEN');
    expect(verkaeuferAntwort(deal, { preisCent: cents(8_100_000) }, forderung, wurf, P)).not.toBe(
      'ANGENOMMEN',
    );
  });
});
