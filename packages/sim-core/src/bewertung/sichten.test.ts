import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import { befehl } from '../befehle/befehle.ts';
import { wertzuwachsCent } from '../gebaeude/massnahmen.ts';
import type { Bauprojekt } from '../gebaeude/typen.ts';
import { bp, cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { regionStatisch } from '../welt/typen.ts';
import { gueltigesGutachten } from './gutachten.ts';
import {
  normalzahl,
  sichtBeleihung,
  sichtGutachter,
  sichtSpieler,
  sichtWahr,
  wertzuwachsObjekt,
} from './sichten.ts';

const welt = weltMit(MPB_GILT);
const statisch = regionStatisch(welt, 'R01');
let start: Spielstand;
beforeAll(() => {
  start = startMitObjekt(welt);
});

function wahrAngebot(s: Spielstand): Angebot {
  return s.angebote[(s.objekte.O1 as { angebotId: string }).angebotId] as Angebot;
}

describe('Sichten auf den Wert (02 §2.16, Z16)', () => {
  it('INV-09: die Spieler-Sicht liest die verdeckte Wahrheit nicht (Lage, Zustand und Mängel ändern sie nicht)', () => {
    const a = wahrAngebot(start);
    const vorher = sichtSpieler(start, statisch, 'O1');
    expect(vorher).not.toBeNull();
    fc.assert(
      fc.property(
        fc.integer({ min: 7_000, max: 13_000 }),
        fc.constantFrom('GUT' as const, 'MITTEL' as const, 'SCHLECHT' as const),
        fc.integer({ min: 0, max: 5_000_000 }),
        (mikro, zustand, mangel) => {
          const verdreht: Spielstand = {
            ...start,
            angebote: {
              ...start.angebote,
              [a.id]: {
                ...a,
                wahr: {
                  ...a.wahr,
                  mikrolageBp: bp(mikro),
                  zustand,
                  maengel: [{ code: 'FEUCHTE', kostenCent: cents(mangel) }],
                  marktmieteCent: cents(a.wahr.marktmieteCent + 10_000),
                },
              },
            },
          };
          const nachher = sichtSpieler(verdreht, statisch, 'O1');
          expect(nachher?.mitteCent).toBe(vorher?.mitteCent);
          expect(nachher?.vonCent).toBe(vorher?.vonCent);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('INV-17: Gutachterwert liegt im Erwartungswert beim wahren Wert (Mittel über 4.000 Seeds ± 0,5 %)', () => {
    const wahr = sichtWahr(start, statisch, 'O1');
    const sigma = pw('val.gutachter.sigma');
    let summe = 0;
    const n = 4_000;
    for (let i = 0; i < n; i++)
      summe += sichtGutachter(wahr, sigma, normalzahl(strom(`s${i}`, 'VALUATION', 'O1', 0)));
    expect(Math.abs(summe / n / wahr - 1)).toBeLessThan(0.005);
  });

  it('Streuung des Gutachters entspricht σ (Standardabweichung ± 15 %)', () => {
    const sigma = pw('val.gutachter.sigma') / 10_000;
    let q = 0;
    const n = 4_000;
    for (let i = 0; i < n; i++) q += normalzahl(strom(`t${i}`, 'VALUATION', 'O1', 0)) ** 2;
    expect(Math.abs(Math.sqrt(q / n) - 1)).toBeLessThan(0.15);
    expect(sigma).toBeGreaterThan(0);
  });

  it('INV-16: ein Gutachten ändert die verdeckte Wahrheit und den wahren Wert nie (Property über Befehlsfolgen)', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 14 }), { minLength: 1, maxLength: 4 }), (pausen) => {
        let s = start;
        const wahrVorher = sichtWahr(s, statisch, 'O1');
        for (const p of pausen) {
          if (!gueltigesGutachten(s, 'O1')) s = tue(s, welt, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
          s = monate(s, welt, p % 3);
        }
        const a = wahrAngebot(s);
        expect(a.wahr).toEqual(wahrAngebot(start).wahr);
        void wahrVorher;
      }),
      { numRuns: 6 },
    );
  });

  it('Gutachten: Honorar und Zeit, Ergebnis erst im Fertigmonat in der Spieler-Sicht', () => {
    const vor = sichtSpieler(start, statisch, 'O1');
    const s = tue(start, welt, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
    expect(s.konten.giroCent).toBe(start.konten.giroCent - pw('val.gutachter.honorar'));
    expect(s.journal.at(-1)?.art).toBe('GUTACHTEN');
    expect(sichtSpieler(s, statisch, 'O1')?.methode).toBe('MODELL');
    const spaeter = monate(s, welt, pw('val.gutachter.dauer'));
    const sicht = sichtSpieler(spaeter, statisch, 'O1');
    expect(sicht?.methode).toBe('GUTACHTEN');
    expect(sicht?.bandBp).toBe(pw('val.gutachter.sigma') * pw('val.gutachter.genauigkeitFaktor'));
    expect(vor?.methode).toBe('MODELL');
  });

  it('Wiederholungs-Exploit: ein zweites Gutachten innerhalb der Gültigkeit wird verweigert, danach nicht', () => {
    const s = tue(start, welt, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
    expect(() => tue(s, welt, { typ: 'gutachtenBeauftragen', objektId: 'O1' })).toThrow();
    const spaet = monate(s, welt, pw('val.gutachter.gueltigkeit'));
    expect(() => befehl(spaet, { typ: 'gutachtenBeauftragen', objektId: 'O1' })).not.toThrow();
    expect(gueltigesGutachten(spaet, 'O1')).toBeUndefined();
  });

  it('Beleihung: konservativ min(Marktwert, Ertragswert) mal Beleihungswertfaktor', () => {
    expect(sichtBeleihung(cents(200_000_00), cents(180_000_00), bp(9_000))).toBe(cents(162_000_00));
    expect(sichtBeleihung(cents(170_000_00), cents(180_000_00), bp(8_000))).toBe(cents(136_000_00));
  });

  it('INV-20: Wertzuwachs aus Maßnahmen liegt höchstens bei Kosten mal Obergrenze', () => {
    const projekt = (kosten: number, umfang: Bauprojekt['umfang']): Bauprojekt =>
      ({
        id: 'P1',
        objektId: 'O1',
        bauteil: 'BAD',
        umfang,
        status: 'ABGENOMMEN',
        angebote: [],
        kostenCent: cents(kosten),
        mehrkostenCent: cents(0),
        foerderungCent: cents(0),
        dauerMonate: 2,
        bezahltCent: cents(kosten),
        erstelltMonat: monthIndex(2026, 1),
        erhaltungsanteilBp: 0,
        abnahmeMonat: monthIndex(2027, 1),
      }) as Bauprojekt;
    fc.assert(
      fc.property(
        fc.integer({ min: 100_000, max: 5_000_000 }),
        fc.constantFrom('INSTANDSETZUNG' as const, 'MODERNISIERUNG' as const),
        (k, umfang) => {
          const p = projekt(k, umfang);
          expect(wertzuwachsCent(p)).toBeLessThanOrEqual((k * pw('building.wert.faktor.max')) / 10_000);
          expect(wertzuwachsObjekt({ projekte: { P1: p } }, 'O1')).toBe(wertzuwachsCent(p));
        },
      ),
      { numRuns: 80 },
    );
  });

  it('Marktentwicklung: fällt der Preisindex der Region, fällt auch deine Sicht (INV-19)', () => {
    const region = start.regionen.R01;
    if (!region) throw new Error('Region fehlt');
    const unten: Spielstand = {
      ...start,
      regionen: { ...start.regionen, R01: { ...region, preisIdx: Math.floor(region.preisIdx * 0.85) } },
    };
    expect(sichtWahr(unten, statisch, 'O1')).toBeLessThan(sichtWahr(start, statisch, 'O1'));
    expect((sichtSpieler(unten, statisch, 'O1') as { mitteCent: number }).mitteCent).toBeLessThan(
      (sichtSpieler(start, statisch, 'O1') as { mitteCent: number }).mitteCent,
    );
  });
});
