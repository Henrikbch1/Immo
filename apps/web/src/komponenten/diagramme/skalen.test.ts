import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  kurzEuro,
  umbrechen,
  verteileMarken,
  wasserfallBalken,
  wasserfallRandLinks,
  wasserfallSkalen,
  ZEICHEN_PX,
} from './skalen.ts';

const zeilen = [
  { schluessel: 'anfang', label: 'Anfang', art: 'summe' as const, wertCent: 1_240_000 },
  { schluessel: 'mieten', label: 'Mieten', art: 'delta' as const, wertCent: 125_000 },
  { schluessel: 'hausgeld', label: 'Hausgeld', art: 'delta' as const, wertCent: -41_000 },
  { schluessel: 'ende', label: 'Ende', art: 'summe' as const, wertCent: 1_324_000 },
];

describe('wasserfallBalken', () => {
  it('Veränderungen hängen am laufenden Stand; der Endstand ist die Summe', () => {
    const b = wasserfallBalken(zeilen);
    expect(b.map((x) => [x.von, x.bis])).toEqual([
      [0, 1_240_000],
      [1_240_000, 1_365_000],
      [1_365_000, 1_324_000],
      [0, 1_324_000],
    ]);
    expect(b[2]?.stand).toBe(zeilen[3]?.wertCent);
  });

  it('Property: Anfang + Σ Veränderungen = Stand nach der letzten Veränderung', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1e9, max: 1e9 }),
        fc.array(fc.integer({ min: -1e8, max: 1e8 }), { maxLength: 8 }),
        (anfang, d) => {
          const z = [
            { schluessel: 'a', label: 'A', art: 'summe' as const, wertCent: anfang },
            ...d.map((w, i) => ({ schluessel: `d${i}`, label: 'D', art: 'delta' as const, wertCent: w })),
          ];
          const b = wasserfallBalken(z);
          expect(b.at(-1)?.stand).toBe(anfang + d.reduce((x, y) => x + y, 0));
        },
      ),
    );
  });
});

describe('wasserfallSkalen', () => {
  it('bildet Werte auf die Breite ab, Null liegt im Bereich, Zeilen überlappen nicht', () => {
    const b = wasserfallBalken(zeilen);
    const s = wasserfallSkalen(b, 400, 200);
    expect(s.x(s.domain[0])).toBeCloseTo(0);
    expect(s.x(s.domain[1])).toBeCloseTo(400);
    expect(s.x(0)).toBeGreaterThanOrEqual(0);
    const ys = b.map((x) => s.zeile(x.schluessel));
    for (let i = 1; i < ys.length; i++)
      expect((ys[i] ?? 0) - (ys[i - 1] ?? 0)).toBeGreaterThanOrEqual(s.hoeheZeile);
    expect(s.ticks.length).toBeGreaterThan(1);
  });

  it('negative Stände: die Skala reicht unter Null', () => {
    const b = wasserfallBalken([
      { schluessel: 'a', label: 'A', art: 'summe', wertCent: 10_000 },
      { schluessel: 'b', label: 'B', art: 'delta', wertCent: -50_000 },
    ]);
    const s = wasserfallSkalen(b, 300, 100);
    expect(s.domain[0]).toBeLessThan(0);
    expect(s.x(-40_000)).toBeGreaterThanOrEqual(0);
  });
});

describe('kurzEuro', () => {
  it('kurze Beträge in Euro, große in Tausend', () => {
    expect(kurzEuro(123_400)).toBe('1.234 €');
    expect(kurzEuro(-250_000)).toBe('−2.500 €');
    expect(kurzEuro(12_800_000)).toBe('128 T€');
  });
});

describe('Beschriftungen im Wasserfall', () => {
  it('bricht an Leerzeichen um und lässt lange Wörter ganz', () => {
    expect(umbrechen('Kontostand zu Monatsanfang', 12)).toEqual(['Kontostand', 'zu', 'Monatsanfang']);
    expect(umbrechen('Kontostand zu Monatsanfang', 16)).toEqual(['Kontostand zu', 'Monatsanfang']);
    expect(umbrechen('Vorauszahlungen', 6)).toEqual(['Vorauszahlungen']);
  });

  it('linker Rand passt zur längsten Zeile und bleibt unter 40 % der Breite', () => {
    const labels = ['Vorauszahlungen', 'Umgelegte Kosten', 'Nachzahlung deines Mieters'];
    for (const breite of [300, 480, 900]) {
      const r = wasserfallRandLinks(labels, breite);
      expect(r.links).toBeLessThanOrEqual(Math.max(72, Math.round(breite * 0.4)));
      for (const z of r.zeilen.flat()) {
        // jede Zeile passt in den Rand, außer ein einzelnes Wort ist länger als der Rand erlaubt
        if (z.includes(' ')) expect(z.length * ZEICHEN_PX + 14).toBeLessThanOrEqual(r.links);
      }
    }
    expect(wasserfallRandLinks(['Anfang', 'Ende'], 900).links).toBeLessThan(80);
  });
});

describe('verteileMarken (U-13)', () => {
  it('lässt Platz, wo genug ist, und rückt enge Namen um ihre Mitte auseinander', () => {
    expect(verteileMarken([10, 60, 110], 15, 0, 200)).toEqual([10, 60, 110]);
    expect(verteileMarken([100, 100, 100], 15, 0, 200)).toEqual([85, 100, 115]);
  });

  it('bleibt am Rand in der Zeichenfläche, hält Abstand und Reihenfolge', () => {
    for (const ys of [
      [0, 1, 2],
      [198, 199, 200],
      [0, 199, 200],
      [50, 52, 90],
    ]) {
      const p = verteileMarken(ys, 15, 0, 200);
      expect(p[0]).toBeGreaterThanOrEqual(0);
      expect(p.at(-1)).toBeLessThanOrEqual(200);
      for (let i = 1; i < p.length; i++)
        expect((p[i] as number) - (p[i - 1] as number)).toBeGreaterThanOrEqual(15 - 1e-9);
    }
  });
});
