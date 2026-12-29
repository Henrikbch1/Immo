import { describe, expect, it } from 'vitest';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { erzeugeGrundriss } from './erzeuge.ts';
import { teile, ueberlappt } from './geometrie.ts';
import { erzeugeLageplan } from './lageplan.ts';
import { GRUNDRISS_PARAMETER } from './parameter.ts';
import { bewerteSchnitt, richtungVon, SCHNITT_CODES, wege, wohnflaecheCm2, zimmerVon } from './schnitt.ts';
import { objektBild } from './select.ts';
import type { Grundriss, Raum, Tuer } from './typen.ts';

const BAUJAHRE = [1905, 1958, 1988, 2010];
const FLAECHEN = [2_500, 2_900, 3_600, 4_381, 5_215, 6_119, 7_000, 8_240, 9_600, 11_300, 13_500, 16_000];

const FAELLE = BAUJAHRE.flatMap((baujahr) =>
  FLAECHEN.flatMap((flaecheM2x100) =>
    [0, 1, 2].map((k) => ({
      baujahr,
      flaecheM2x100,
      bremen: k === 1,
      id: `A-R01-${baujahr}-${flaecheM2x100}-${k}`,
    })),
  ),
);

const zeichne = (f: (typeof FAELLE)[number]): Grundriss =>
  erzeugeGrundriss(f, (...s) => strom('grundriss-test', 'GRUNDRISS', f.id, ...s));

const PLAENE = FAELLE.map((f) => ({ f, g: zeichne(f) }));

/** Räume, die man von der Wohnungstür aus erreicht. */
function erreichbar(g: Grundriss): Set<string> {
  const da = new Set(['TREPPENHAUS']);
  for (let neu = true; neu; ) {
    neu = false;
    for (const t of g.tueren)
      for (const [a, b] of [
        [t.von, t.nach],
        [t.nach, t.von],
      ] as const)
        if (da.has(a) && !da.has(b)) {
          da.add(b);
          neu = true;
        }
  }
  return da;
}

describe('Grundriss-Generator', () => {
  it('trifft die Wohnfläche aus dem Exposé auf einen halben Quadratmeter genau, der Balkon zählt zu einem Viertel', () => {
    for (const { f, g } of PLAENE)
      expect(Math.abs(wohnflaecheCm2(g) / 100 - f.flaecheM2x100), f.id).toBeLessThanOrEqual(50);
  });

  it('legt keine zwei Räume übereinander', () => {
    for (const { f, g } of PLAENE)
      g.raeume.forEach((a, i) => {
        for (const b of g.raeume.slice(i + 1))
          for (const x of teile(a))
            for (const y of teile(b)) expect(ueberlappt(x, y), `${f.id} ${a.id} ${b.id}`).toBe(false);
      });
  });

  it('jeder Raum ist erreichbar, jedes Zimmer hat ein Fenster, Bad und Küche fehlen nie', () => {
    for (const { f, g } of PLAENE) {
      const da = erreichbar(g);
      for (const r of g.raeume) expect(da.has(r.id), `${f.id} ${r.id}`).toBe(true);
      for (const r of zimmerVon(g))
        expect(
          g.fenster.some((x) => x.raum === r.id),
          `${f.id} ${r.id}`,
        ).toBe(true);
      expect(g.raeume.filter((r) => r.art === 'BAD').length, f.id).toBe(1);
      expect(
        g.raeume.some((r) => r.art === 'KUECHE' || r.art === 'WOHNKUECHE'),
        f.id,
      ).toBe(true);
      expect(zimmerVon(g).length, f.id).toBe(g.zimmer);
    }
  });

  it('gleiche Eingaben ergeben dieselbe Zeichnung, eine andere Kennung eine andere', () => {
    const f = FAELLE[40] as (typeof FAELLE)[number];
    expect(zeichne(f)).toEqual(zeichne(f));
    expect(zeichne(f)).not.toEqual(zeichne({ ...f, id: 'A-R01-1-1' }));
  });

  it('es kommen gute und schwierige Schnitte vor', () => {
    const urteile = PLAENE.map(({ g }) => bewerteSchnitt(g).urteil);
    const anteil = (u: string) => urteile.filter((x) => x === u).length / urteile.length;
    expect(anteil('GUT')).toBeGreaterThan(0.2);
    expect(anteil('GUT')).toBeLessThan(0.7);
    expect(anteil('SCHWACH')).toBeGreaterThan(0.03);
  });
});

describe('Schnitt', () => {
  const raum = (id: string, art: Raum['art']): Raum => ({ id, art, x: 0, y: 0, b: 300, t: 400 });
  const tuer = (von: string, nach: string): Tuer => ({
    von,
    nach,
    art: 'TUER',
    band: 'ANFANG',
    auf: 1,
    lage: 'W',
    x: 0,
    y: 0,
    b: 80,
    t: 12,
  });

  it('erkennt gefangene Zimmer an den Türen', () => {
    const raeume = [
      raum('flur', 'FLUR'),
      raum('wohnen', 'WOHNEN'),
      raum('schlafen', 'SCHLAFEN'),
      raum('bad', 'BAD'),
    ];
    const eingang = tuer('TREPPENHAUS', 'flur');
    const frei = [eingang, tuer('flur', 'wohnen'), tuer('flur', 'schlafen'), tuer('flur', 'bad')];
    expect(wege({ raeume, tueren: frei })).toEqual({ durchgang: [], gefangen: [], durch: {} });
    const verkettet = [eingang, tuer('flur', 'wohnen'), tuer('wohnen', 'schlafen'), tuer('flur', 'bad')];
    expect(wege({ raeume, tueren: verkettet })).toEqual({
      durchgang: ['wohnen'],
      gefangen: ['schlafen'],
      durch: { schlafen: 'wohnen' },
    });
    // Eine zusätzliche Tür zwischen zwei Zimmern mit eigenem Flurzugang fängt niemanden.
    expect(wege({ raeume, tueren: [...frei, tuer('wohnen', 'schlafen')] }).gefangen).toEqual([]);
  });

  // 240 Pläne dauern allein gut 2 s, neben anderen Läufen länger.
  it('nennt den Raum, der am meisten stört, mit dem richtigen Weg; eine Küche am Wohnzimmer stört nicht', {
    timeout: 20_000,
  }, () => {
    let kuecheAmWohnen = 0;
    for (const baujahr of [1896, 1904, 1925, 1965])
      for (let k = 0; k < 60; k++) {
        const { grundriss: g, schnitt } = objektBild({
          seed: 'wege',
          id: `A-R01-${k}-1`,
          bremen: true,
          flaecheM2x100: 4_500 + (k % 12) * 500,
          baujahr,
        });
        const w = schnitt.merkmale.find((m) => m.code === 'WEGE')?.werte ?? {};
        const { gefangen, durch } = wege(g);
        if (gefangen.length === 0) {
          expect(w).toMatchObject({ raum: '', stoert: 0 });
          continue;
        }
        expect(w.durch).toBe(durch[w.raum as string]);
        const art = (id: string) => g.raeume.find((r) => r.id === id)?.art;
        const harmlos = gefangen.every(
          (id) => art(id) === 'KUECHE' && ['WOHNEN', 'WOHNKUECHE'].includes(art(durch[id] ?? '') ?? ''),
        );
        expect(w.stoert).toBe(harmlos ? 0 : 1);
        if (harmlos) kuecheAmWohnen++;
      }
    expect(kuecheAmWohnen).toBeGreaterThan(0);
  });

  it('Straße nach Norden heißt Hof nach Süden, mit Blick auf die Straße liegt rechts der Westen', () => {
    expect(richtungVon(0, 'STRASSE')).toBe(0);
    expect(richtungVon(0, 'HOF')).toBe(4);
    // Auf dem Blatt liegt die Straße unten. Ist unten Süden, dann ist rechts Osten und links Westen.
    expect(richtungVon(4, 'RECHTS')).toBe(2);
    expect(richtungVon(4, 'LINKS')).toBe(6);
  });

  it('dieselbe Wohnung ist mit Wohnzimmer nach Süden besser als nach Norden', () => {
    const einseitig = PLAENE.map((p) => p.g).find((g) => g.haustyp === 'EINSEITIG') as Grundriss;
    const sued = bewerteSchnitt({ ...einseitig, strasse: 4 }).punkte;
    expect(sued).toBeGreaterThan(bewerteSchnitt({ ...einseitig, strasse: 0 }).punkte);
  });

  it('die Gewichte ergeben 100, die Punkte bleiben zwischen 0 und 100', () => {
    expect(SCHNITT_CODES.reduce((n, c) => n + pw(`grundriss.gewicht.${c}`), 0)).toBe(100);
    for (const { g } of PLAENE)
      for (const m of bewerteSchnitt(g).merkmale) {
        expect(m.punkte).toBeGreaterThanOrEqual(0);
        expect(m.punkte).toBeLessThanOrEqual(100);
      }
  });

  it('jeder geschätzte Parameter nennt seine Lücke', () => {
    for (const p of Object.values(GRUNDRISS_PARAMETER))
      expect(p.luecke, p.id).toBe(p.status === 'GESCHÄTZT' ? 'LR-92' : undefined);
  });
});

describe('Lageplan', () => {
  it('kein Nachbarhaus steht im eigenen Haus, die Wohnung liegt darin', () => {
    for (const { f, g } of PLAENE) {
      const plan = erzeugeLageplan(g, strom('grundriss-test', 'GRUNDRISS', f.id, 'lageplan'));
      const box = (p: readonly (readonly [number, number])[]) => {
        const xs = p.map((q) => q[0]);
        const ys = p.map((q) => q[1]);
        return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      };
      const eigen = plan.haeuser.filter((h) => h.art === 'EIGEN');
      expect(eigen.length).toBe(1);
      const e = box((eigen[0] as (typeof eigen)[number]).umriss);
      const w = box(plan.wohnung);
      expect(w.x0 >= e.x0 && w.x1 <= e.x1 && w.y0 >= e.y0 && w.y1 <= e.y1, f.id).toBe(true);
      for (const h of plan.haeuser) {
        if (h.art === 'EIGEN') continue;
        const n = box(h.umriss);
        const tief = Math.min(
          Math.min(e.x1, n.x1) - Math.max(e.x0, n.x0),
          Math.min(e.y1, n.y1) - Math.max(e.y0, n.y0),
        );
        expect(tief, `${f.id} ${g.haustyp}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('objektBild liefert Grundriss, Lageplan und Schnitt aus öffentlichen Angaben', () => {
    const a = { seed: 'x', id: 'A-R01-320-3', bremen: true, flaecheM2x100: 4_381, baujahr: 1981 };
    expect(objektBild(a)).toEqual(objektBild(a));
    expect(objektBild(a).schnitt).toEqual(bewerteSchnitt(objektBild(a).grundriss));
  });
});
