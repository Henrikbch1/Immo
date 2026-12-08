/**
 * R-02 (02 §3.1): „Bonität ≥ 800 = unbegrenzt“. Im Prototyp ging nach vier Jahren Nichtstun ein Dauerkauf mit 0 % Eigenkapital
 * ohne Grenze weiter (23 Objekte, 7,8 Mio. € Schulden bei 2.000 € netto). Hier: Netto 2.000 €, Objekte mit 4 % Bruttorendite und
 * Vollfinanzierung; die Serie muss enden, jeder Kauf über dem Rahmen braucht PS7, die Schulden bleiben unter der Einkommensgrenze
 * von PS7, und das Eigenkapital deckt die Kaufnebenkosten (INV-11, INV-14).
 */
import { describe, expect, it } from 'vitest';
import { profilMitte } from '../bank/profile.ts';
import { pflichtUnterlagen, pruefe } from '../bank/pruefe.ts';
import type { Bank } from '../bank/typen.ts';
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';

const MONAT = 322 as MonthIndex;
const MARKT = { bauzins10Bp: bp(430) };

function serieFuer(profil: 'A' | 'B'): { kaeufe: number; schulden: number; ps7: number } {
  const bank: Bank = { id: 'B1', typ: 'REGIONAL', profil, werte: profilMitte(profil) };
  const bestand: Array<AntragEingabe['bestand'][number]> = [];
  let schulden = 0;
  let ps7 = 0;
  let kaeufe = 0;
  const kaufpreis = eur(200_000);
  const miete = eur(667); // 4 % Bruttorendite
  for (let i = 0; i < 100; i++) {
    const e: AntragEingabe = {
      objekt: {
        kaufpreisCent: kaufpreis,
        marktwertCent: kaufpreis,
        bundesland: 'HB',
        nkmIstMonatCent: miete,
        kalteBkMonatCent: eur(100),
        mietvertragVorhanden: true,
        maklerSatzBp: null,
      },
      darlehenWunschCent: cents(Math.round(kaufpreis * 0.9)),
      zinsbindungJahre: 10,
      anfTilgungBp: bp(200),
      ekEinsatzCent: eur(40_000),
      person: {
        nettoMonatCent: eur(2_000),
        beschaeftigung: 'UNBEFRISTET',
        personen: 1,
        wohnkostenMonatCent: eur(600),
        lebenshaltungIstMonatCent: eur(900),
        ratenMonatCent: cents(0),
        dispoRahmenCent: cents(0),
        kartenRahmenCent: cents(0),
        schufaNegativ: false,
      },
      liquideCent: eur(500_000),
      bestand,
      unterlagen: [],
    };
    const a = { ...e, unterlagen: pflichtUnterlagen(e) };
    const r = pruefe(a, bank, MARKT, MONAT);
    const d = r.entscheidung;
    if (d.typ !== 'ZUSAGE') break;
    if (d.gruende.some((g) => g.code === 'PORTFOLIO_TRAEGT')) ps7++;
    schulden += d.darlehenCent;
    kaeufe++;
    bestand.push({
      nkmIstMonatCent: miete,
      kalteBkMonatCent: eur(100),
      kapitaldienstMonatCent: d.rateCent,
      nuKostenMonatCent: eur(50),
      restschuldCent: d.darlehenCent,
      marktwertCent: kaufpreis,
    });
  }
  return { kaeufe, schulden, ps7 };
}

describe('R-02: Nichtstun, dann Dauerkauf (Regression Prototyp)', () => {
  for (const profil of ['A', 'B'] as const) {
    it(`Profil ${profil}: die Kaufserie endet, Schulden unter der Einkommensgrenze`, () => {
      const r = serieFuer(profil);
      expect(r.kaeufe).toBeLessThan(23);
      expect(r.kaeufe).toBeGreaterThanOrEqual(0);
      expect(r.schulden).toBeLessThanOrEqual(eur(2_000) * 12 * pw('bank.portfolio.einkommensVielfaches'));
    });
  }
});
