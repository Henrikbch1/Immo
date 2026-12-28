import { describe, expect, it } from 'vitest';
import { bauteileVorKauf } from '../gebaeude/bauteile.ts';
import { pw } from '../parameter/parameter.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { istMessung, merkmalZu, STATIONEN, stellenDer } from './stellen.ts';
import { type Blick, STELLEN } from './typen.ts';
import { blickAuf, feuchteStellen, genauerHinsehen, mangelAn } from './zeichen.ts';

const ANGEBOTE = vieleAngebote(5_000);

describe('Stellen', () => {
  it.each(['ETW', 'MFH'] as const)('%s: jede Stelle gehört zu genau einer Station', (art) => {
    expect(STATIONEN.flatMap((s) => stellenDer(s, art)).sort()).toEqual([...STELLEN].sort());
  });

  it('in der Wohnung zahlt Dach und Fenster die Gemeinschaft, im Haus du', () => {
    expect(merkmalZu('DACH', 'ETW')).toBe('WEG');
    expect(merkmalZu('DACH', 'MFH')).toBe('GEWERKE');
    expect(merkmalZu('WAENDE', 'ETW')).toBeNull();
  });
});

describe('Zeichen', () => {
  it('dieselbe Stelle zeigt immer dasselbe, unabhängig von Reihenfolge und Verlauf', () => {
    for (const a of ANGEBOTE.slice(0, 100)) {
      const vor = STELLEN.map((s) => blickAuf(a, s, SEED));
      const zurueck = [...STELLEN].reverse().map((s) => blickAuf({ ...a, wahr: { ...a.wahr } }, s, SEED));
      expect(zurueck.reverse()).toEqual(vor);
    }
  });

  it('Quoten bei Mangel, Fehlalarm und genauerem Hinsehen stimmen auf 2 Punkte', () => {
    const n = { mangel: 0, deutlich: 0, hinweis: 0, ohne: 0, falsch: 0, zeichen: 0, richtig: 0 };
    for (const a of ANGEBOTE)
      for (const s of STELLEN) {
        if (istMessung(s)) continue;
        const b = blickAuf(a, s, SEED);
        const echt = mangelAn(a, s, SEED) !== undefined;
        if (echt) {
          n.mangel += 1;
          if (b.stufe === 'DEUTLICH') n.deutlich += 1;
          if (b.stufe === 'HINWEIS') n.hinweis += 1;
        } else {
          n.ohne += 1;
          if (b.stufe === 'HINWEIS') n.falsch += 1;
        }
        if (b.stufe === 'UNAUFFAELLIG') continue;
        n.zeichen += 1;
        if ((genauerHinsehen(a, s, b, SEED).genauer === 'SCHADEN') === echt) n.richtig += 1;
      }
    const nah = (ist: number, soll: number) => expect(Math.abs(ist * 10_000 - soll)).toBeLessThan(200);
    nah(n.deutlich / n.mangel, pw('rundgang.mangel.deutlich'));
    nah(n.hinweis / n.mangel, pw('rundgang.mangel.hinweis'));
    nah(n.falsch / n.ohne, pw('rundgang.harmlos.hinweis'));
    nah(n.richtig / n.zeichen, pw('rundgang.genauer.treffer'));
  });

  it('ein Blick nennt weder Mangel noch Betrag', () => {
    const erlaubt: (keyof Blick)[] = ['stufe', 'variante', 'einbauJahr', 'wo', 'genauer'];
    for (const a of ANGEBOTE.slice(0, 500))
      for (const s of STELLEN) {
        const b = genauerHinsehen(a, s, blickAuf(a, s, SEED), SEED);
        for (const k of Object.keys(b)) expect(erlaubt).toContain(k);
        if (merkmalZu(s, a.objektart) === null) expect(b.stufe).not.toBe('DEUTLICH');
      }
  });

  it('das Typenschild nennt das Baujahr der Heizung, das auch nach dem Kauf gilt', () => {
    for (const a of ANGEBOTE.slice(0, 200))
      expect(blickAuf(a, 'HEIZUNG', SEED).einbauJahr).toBe(
        bauteileVorKauf(a, SEED, a.eingestellt).find((b) => b.typ === 'HEIZUNG')?.einbauJahr,
      );
  });

  it('Feuchte sitzt an einer oder zwei verschiedenen Stellen', () => {
    const zahlen = new Set<number>();
    for (const a of ANGEBOTE.slice(0, 500)) {
      const st = feuchteStellen(a, SEED);
      expect(new Set(st).size).toBe(st.length);
      zahlen.add(st.length);
    }
    expect([...zahlen].sort()).toEqual([1, 2]);
  });

  it('Wohnung: Feuchte sitzt nie im Keller, und der Ort des Zeichens dort verrät nicht, ob etwas dahintersteckt', () => {
    const orte = { mitMangel: new Set<string>(), harmlos: new Set<string>() };
    for (const a of ANGEBOTE) {
      if (a.objektart !== 'ETW') continue;
      expect(feuchteStellen(a, SEED)).not.toContain('KELLER');
      const b = blickAuf(a, 'KELLER', SEED);
      if (b.wo) orte[mangelAn(a, 'KELLER', SEED) ? 'mitMangel' : 'harmlos'].add(b.wo);
    }
    expect([...orte.mitMangel].sort()).toEqual(['ROHRE', 'WAND']);
    expect([...orte.harmlos].sort()).toEqual(['ROHRE', 'WAND']);
    expect(merkmalZu('KELLER', 'ETW', 'WAND')).toBe('WEG');
    expect(merkmalZu('KELLER', 'MFH', 'WAND')).toBe('FEUCHTE');
  });
});
