/** Ein Haus, eine Wahrheit (ZR T3): Die Bauteile stehen vor dem Kauf fest und bleiben nach dem Kauf dieselben. */
import { describe, expect, it } from 'vitest';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { bauteileVorKauf, gebaeudeErzeugen } from './bauteile.ts';

describe('Bauteile vor dem Kauf', () => {
  it('Einbaujahre sind vor und nach dem Kauf gleich, auch 1 bis 12 Monate später', () => {
    vieleAngebote(200).forEach((a, i) => {
      const spaeter = (a.eingestellt + 1 + (i % 12)) as MonthIndex;
      const vorher = bauteileVorKauf(a, SEED, a.eingestellt);
      const g = gebaeudeErzeugen({
        objektId: `O${i}`,
        angebot: a,
        baujahr: a.wahr.baujahr,
        zustand: a.wahr.zustand,
        flaecheM2x100: a.wahr.flaecheM2x100,
        monat: spaeter,
        rng: (name, ...k) => strom(SEED, name, ...k),
        alleineigentum: a.objektart === 'MFH',
        maengel: a.wahr.maengel.flatMap((m) =>
          m.bauteil ? [{ bauteil: m.bauteil, kostenCent: m.kostenCent }] : [],
        ),
      });
      expect(g.bauteile).toEqual(bauteileVorKauf(a, SEED, spaeter));
      expect(g.bauteile.map((b) => b.einbauJahr)).toEqual(vorher.map((b) => b.einbauJahr));
      expect(g.heizung.einbauJahr).toBe(vorher.find((b) => b.typ === 'HEIZUNG')?.einbauJahr);
    });
  });

  it('ein altes Typenschild ist ein Hinweis, aber kein Beweis', () => {
    let altMitMangel = 0;
    let alt = 0;
    for (const a of vieleAngebote(4_000)) {
      const h = bauteileVorKauf(a, SEED, a.eingestellt).find((b) => b.typ === 'HEIZUNG');
      if (!h) continue;
      const alter = jahrVon(a.eingestellt) - h.einbauJahr;
      if (alter < 20) continue;
      alt += 1;
      if (h.mangel) altMitMangel += 1;
    }
    expect(altMitMangel / alt).toBeGreaterThan(0.2);
    expect(altMitMangel / alt).toBeLessThan(0.8);
  });
});
