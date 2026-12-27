import { describe, expect, it } from 'vitest';
import { hausAufteilung } from './aufteilung.ts';
import { teile, ueberlappt } from './geometrie.ts';
import { einrichtung } from './moebel.ts';
import { wohnflaecheCm2 } from './schnitt.ts';
import { type HausBild, hausBild, objektBild } from './select.ts';

const BAUJAHRE = [1905, 1958, 1988, 2010];
const PAARE = [
  [2_500, 2_700],
  [4_381, 7_000],
  [7_000, 8_240],
  [2_500, 16_000],
  [16_000, 9_000],
] as const;

const FAELLE = BAUJAHRE.flatMap((baujahr) =>
  PAARE.flatMap(([links, rechts], i) =>
    [3, 4, 7].map((n) => ({
      seed: 'haus-test',
      id: `A-R01-${baujahr}-${i}-${n}`,
      bremen: i % 2 === 0,
      baujahr,
      flaechenM2x100: hausAufteilung(n).map((l) => (l.stapel === 0 ? links : rechts)),
    })),
  ),
);
const HAEUSER = FAELLE.map((f) => ({ f, h: hausBild(f) }));

const xs = (p: readonly (readonly [number, number])[]) => p.map((q) => q[0]);
const ys = (p: readonly (readonly [number, number])[]) => p.map((q) => q[1]);

describe('Aufteilung des Hauses', () => {
  it('bis drei Einheiten eine Wohnung je Geschoss, sonst zwei; bei ungerader Zahl bleibt das Erdgeschoss rechts frei', () => {
    expect(hausAufteilung(3).map((l) => [l.etage, l.stapel])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
    expect(hausAufteilung(5).map((l) => [l.etage, l.stapel])).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 0],
      [2, 1],
    ]);
    for (let n = 3; n <= 8; n++) {
      const plaetze = hausAufteilung(n).map((l) => `${l.etage}-${l.stapel}`);
      expect(new Set(plaetze).size).toBe(n);
    }
  });
});

describe('Mehrfamilienhaus', () => {
  it('jede Wohnung trifft ihre Fläche aus dem Exposé auf einen halben Quadratmeter genau', () => {
    for (const { f, h } of HAEUSER)
      for (const w of h.wohnungen)
        expect(
          Math.abs(wohnflaecheCm2(w.grundriss) / 100 - (f.flaechenM2x100[w.nr - 1] as number)),
          `${f.id} ${w.nr}`,
        ).toBeLessThanOrEqual(50);
  });

  it('Wohnungen übereinander haben denselben Grundriss', () => {
    for (const { h } of HAEUSER)
      for (const stapel of [0, 1]) {
        const [erste, ...rest] = h.wohnungen.filter((w) => w.stapel === stapel);
        for (const w of rest) expect(w.grundriss.raeume).toEqual(erste?.grundriss.raeume);
      }
  });

  it('links, Treppenhaus und rechts überlappen nicht, jede Wohnungstür liegt am gemeinsamen Treppenhaus', () => {
    for (const { f, h } of HAEUSER) {
      const t = h.treppenhaus;
      for (const w of h.wohnungen) {
        for (const r of w.grundriss.raeume)
          for (const q of teile(r)) expect(ueberlappt(q, t), `${f.id} ${w.nr} ${r.id}`).toBe(false);
        const x = xs(w.grundriss.umriss);
        if (w.stapel === 0) expect(Math.max(...x), f.id).toBeLessThanOrEqual(0);
        else expect(Math.min(...x), f.id).toBeGreaterThanOrEqual(t.b);
        const tuer = w.grundriss.tueren.find((q) => q.von === 'TREPPENHAUS');
        expect(tuer && tuer.y >= t.y && tuer.y + tuer.t <= t.y + t.t, f.id).toBe(true);
      }
    }
  });

  it('zur Straße schließt das Haus bündig ab, und alle Wohnungen liegen darin', () => {
    for (const { f, h } of HAEUSER) {
      const front = Math.max(...ys(h.umriss));
      for (const w of h.wohnungen) {
        expect(Math.max(...ys(w.grundriss.umriss)), f.id).toBe(front);
        expect(Math.min(...xs(w.grundriss.umriss)), f.id).toBeGreaterThanOrEqual(Math.min(...xs(h.umriss)));
        expect(Math.max(...xs(w.grundriss.umriss)), f.id).toBeLessThanOrEqual(Math.max(...xs(h.umriss)));
      }
    }
  });

  it('gleiche Eingaben ergeben dasselbe Haus, eine andere Kennung ein anderes', () => {
    const f = FAELLE[4] as (typeof FAELLE)[number];
    expect(hausBild(f)).toEqual(hausBild(f));
    expect(hausBild(f)).not.toEqual(hausBild({ ...f, id: 'A-R01-1-1' }));
  });

  it('Häuser aus alten Spielständen mit lauter verschiedenen Flächen bekommen auch einen Plan', () => {
    for (let k = 0; k < 6; k++) {
      const flaechenM2x100 = Array.from(
        { length: 3 + k },
        (_, i) => 2_500 + ((k * 7_919 + i * 4_457) % 13_500),
      );
      const h = hausBild({
        seed: 'alt',
        id: `A-${k}`,
        bremen: false,
        baujahr: BAUJAHRE[k % 4] as number,
        flaechenM2x100,
      });
      expect(h.wohnungen.length).toBe(flaechenM2x100.length);
    }
  });
});

describe('Einrichtung', () => {
  const g = objektBild({
    seed: 'x',
    id: 'A-1',
    bremen: false,
    flaecheM2x100: 7_400,
    baujahr: 1965,
  }).grundriss;
  const arten = (bewohnt: boolean, einbaukueche: boolean) =>
    new Set(einrichtung(g.moebel, { bewohnt, einbaukueche }).map((m) => m.art));

  it('bewohnt mit Bad und Küche, leer nur das Bad und eine vorhandene Einbauküche, Möbel nur auf Wunsch', () => {
    const wohnt = arten(true, false);
    expect(wohnt.has('KUECHENZEILE') && wohnt.has('WC')).toBe(true);
    expect(wohnt.has('SOFA')).toBe(false);
    const alles = einrichtung(g.moebel, { bewohnt: true, einbaukueche: true, moebliert: true });
    expect(alles.some((m) => m.art === 'SOFA')).toBe(true);
    const mit = arten(false, true);
    const ohne = arten(false, false);
    expect(mit.has('KUECHENZEILE') && mit.has('WC')).toBe(true);
    expect(ohne.has('WC')).toBe(true);
    for (const art of ohne) expect(['WANNE', 'DUSCHE', 'WC', 'WASCHTISCH']).toContain(art);
  });

  it('leere Wohnungen haben manchmal eine Küche und manchmal nicht', () => {
    const alle = HAEUSER.flatMap(({ h }: { h: HausBild }) => h.wohnungen.map((w) => w.einbaukueche));
    expect(new Set(alle).size).toBe(2);
  });
});

describe('Farben im Lageplan', () => {
  it('Aufgänge desselben Hauses haben ein Dach, die Nachbarschaft ist bunt, kein Baum steht mitten im Haus', () => {
    const farben = new Set<string>();
    for (const { h } of HAEUSER) {
      const eigen = h.lageplan.haeuser.find((q) => q.art === 'EIGEN');
      for (const q of h.lageplan.haeuser) {
        farben.add(q.farbe);
        if (q.art === 'AUFGANG') expect(q.farbe).toBe(eigen?.farbe);
      }
      for (const b of h.lageplan.baeume)
        for (const q of h.lageplan.haeuser.filter((x) => x.umriss.length === 4)) {
          const drin =
            b.x > Math.min(...xs(q.umriss)) &&
            b.x < Math.max(...xs(q.umriss)) &&
            b.y > Math.min(...ys(q.umriss)) &&
            b.y < Math.max(...ys(q.umriss));
          expect(drin).toBe(false);
        }
    }
    expect(farben.size).toBeGreaterThanOrEqual(6);
  });
});
