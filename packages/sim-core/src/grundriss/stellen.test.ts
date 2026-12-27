import { describe, expect, it } from 'vitest';
import { strom } from '../kern/zufall.ts';
import type { Stelle } from '../rundgang/typen.ts';
import { erzeugeGrundriss } from './erzeuge.ts';
import { teile } from './geometrie.ts';
import { stellenImPlan } from './stellen.ts';
import type { Grundriss } from './typen.ts';

const PLAENE = [1905, 1958, 1988, 2010].flatMap((baujahr) =>
  [2_500, 2_900, 3_300, 3_900, 4_600, 5_400, 6_300, 7_400, 8_800, 10_500, 12_500, 14_000].flatMap(
    (flaecheM2x100) =>
      [0, 1, 2, 3].map((k) => {
        const id = `${baujahr}-${flaecheM2x100}-${k}`;
        const g = erzeugeGrundriss({ flaecheM2x100, baujahr, bremen: k % 2 === 1 }, (...s) =>
          strom('stellen-test', 'GRUNDRISS', id, ...s),
        );
        return { id, g };
      }),
  ),
);

const WOHNUNG: Stelle[] = [
  'SICHERUNGSKASTEN',
  'FENSTER',
  'BAD',
  'KUECHE',
  'WAENDE',
  'AUSSENECKE',
  'BODEN',
  'FLAECHE',
  'TREPPENHAUS',
];

const drin = (g: Grundriss, p: { raum: string; x: number; y: number }) =>
  (p.raum === 'TREPPENHAUS' ? [g.treppenhaus] : teile(g.raeume.find((r) => r.id === p.raum) as never)).some(
    (r) => p.x >= r.x && p.x <= r.x + r.b && p.y >= r.y && p.y <= r.y + r.t,
  );

describe('Stellen im Grundriss', () => {
  it('deckt alle Haustypen ab', () => {
    expect(new Set(PLAENE.map((p) => p.g.haustyp)).size).toBe(4);
    expect(new Set(PLAENE.map((p) => p.g.zimmer)).size).toBeGreaterThanOrEqual(5);
  });

  it('jede Stelle liegt in ihrem Raum und mindestens 60 cm neben der nächsten', () => {
    for (const { id, g } of PLAENE)
      for (const art of ['ETW', 'MFH'] as const) {
        const liegt = stellenImPlan(g, art);
        expect(Object.keys(liegt).sort(), id).toEqual(
          [...WOHNUNG, ...(art === 'ETW' ? ['HEIZUNG'] : [])].sort(),
        );
        const punkte = Object.entries(liegt);
        punkte.forEach(([s, p], i) => {
          expect(drin(g, p), `${id} ${s}`).toBe(true);
          for (const [t, q] of punkte.slice(i + 1))
            expect(Math.hypot(p.x - q.x, p.y - q.y), `${id} ${s} ${t}`).toBeGreaterThanOrEqual(60);
        });
      }
  });

  it('das Bad liegt im Bad, die Küche in Küche oder Wohnküche, der Sicherungskasten hinter der Wohnungstür', () => {
    for (const { id, g } of PLAENE) {
      const liegt = stellenImPlan(g, 'ETW');
      const art = (s: Stelle) => g.raeume.find((r) => r.id === liegt[s]?.raum)?.art;
      expect(art('BAD'), id).toBe('BAD');
      expect(['KUECHE', 'WOHNKUECHE'], id).toContain(art('KUECHE'));
      const tuer = g.tueren.find((t) => t.von === 'TREPPENHAUS');
      expect(liegt.SICHERUNGSKASTEN?.raum, id).toBe(tuer?.nach);
    }
  });

  it('Referenzpläne: eine Änderung am Generator oder an der Lage fällt hier auf', () => {
    const wahl = ['1905-3300-0', '1905-14000-2', '1905-7400-1', '1958-5400-0', '1988-2500-2', '2010-8800-3'];
    expect(
      wahl.map((id) => {
        const g = PLAENE.find((p) => p.id === id)?.g as Grundriss;
        const liegt = stellenImPlan(g, 'ETW');
        return `${id} ${g.haustyp}: ${Object.entries(liegt)
          .map(([s, p]) => `${s} ${p.raum} ${p.x},${p.y}`)
          .join('; ')}`;
      }),
    ).toMatchInlineSnapshot(`
      [
        "1905-3300-0 EINSEITIG: TREPPENHAUS TREPPENHAUS 296,-138; SICHERUNGSKASTEN flur 289,35; BAD bad 445,125; FENSTER wohnen 140,595; AUSSENECKE wohnen 500,595; KUECHE kueche 35,125; HEIZUNG kueche 140,35; FLAECHE flur 289,200; WAENDE wohnen 35,445; BODEN wohnen 260,445",
        "1905-14000-2 ZEILE: TREPPENHAUS TREPPENHAUS -1497,773; SICHERUNGSKASTEN flur -1321,540; BAD bad -1261,838; FENSTER wohnen -676,35; AUSSENECKE schlafen -836,1033; KUECHE kueche -925,793; HEIZUNG kueche -1105,643; FLAECHE flur -871,540; WAENDE wohnen -1321,230; BODEN schlafen -626,838",
        "1905-7400-1 FLUEGEL: TREPPENHAUS TREPPENHAUS -849,992; SICHERUNGSKASTEN flur -670,986; BAD bad -229,723; FENSTER wohnen -102,1499; AUSSENECKE schlafen -304,35; KUECHE kueche -304,473; HEIZUNG kueche -154,383; FLAECHE flur -565,1091; WAENDE wohnen -357,1349; BODEN berliner -253,986",
        "1958-5400-0 ZEILE: TREPPENHAUS TREPPENHAUS 772,619; SICHERUNGSKASTEN flur 590,407; BAD bad 539,170; FENSTER wohnen 215,855; AUSSENECKE schlafen 35,35; KUECHE kueche 489,660; HEIZUNG kueche 489,510; FLAECHE flur 320,407; WAENDE wohnen 35,690; BODEN schlafen 230,170",
        "1988-2500-2 EINSEITIG: TREPPENHAUS TREPPENHAUS -218,-134; SICHERUNGSKASTEN flur -223,35; BAD bad -71,110; FENSTER wohnen -243,488; AUSSENECKE wohnen -438,488; KUECHE kueche -438,95; HEIZUNG kueche -348,35; FLAECHE flur -208,155; WAENDE wohnen -438,323; BODEN wohnen -228,323",
        "2010-8800-3 ZEILE: TREPPENHAUS TREPPENHAUS 1003,267; SICHERUNGSKASTEN flur 821,472; BAD bad 783,200; FENSTER wohnen 411,1000; AUSSENECKE schlafen 35,35; KUECHE wohnen 291,790; HEIZUNG wohnen 291,580; FLAECHE flur 506,472; WAENDE wohnen 426,685; BODEN schlafen 185,200",
      ]
    `);
  });
});
