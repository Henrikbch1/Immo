import { monatsSchritt, neuesSpiel, regionVerlauf, type Spielstand } from '@immo/sim-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { WELT } from '../finanzierung/testHilfe.ts';
import {
  type Entwicklung,
  entwicklung,
  entwicklungText,
  renditeText,
  tabellenPunkte,
  trendBp,
} from './verlauf.ts';

const NEU = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const ID = WELT.regionen[0]?.id as string;
const glatt = (t: string) => t.replace(/[\u00a0\u202f]/g, ' ');
let halb: Spielstand;
let lang: Spielstand;
beforeAll(() => {
  let s = NEU;
  for (let i = 0; i < 14; i++) {
    s = monatsSchritt(s, WELT);
    if (i === 4) halb = s;
  }
  lang = s;
});

describe('Entwicklung einer Region', () => {
  it('ohne gespielten Monat gibt es nichts zu zeigen, danach zählt die Zeit seit Spielbeginn, dann ein Jahr', () => {
    expect(entwicklung(NEU, WELT, ID)).toBeNull();
    expect(trendBp(halb, WELT, ID)).toBeNull();
    expect(glatt(entwicklung(halb, WELT, ID)?.zeitraum ?? '')).toMatch(/^seit \p{L}+ \d{4}$/u);
    expect(glatt(entwicklung(lang, WELT, ID)?.zeitraum ?? '')).toBe('in den letzten 12 Monaten');
    expect(trendBp(lang, WELT, ID)).toBe(entwicklung(lang, WELT, ID)?.region.preis);
  });

  it('Linien beginnen bei null, der Schnitt zählt jede Region einmal', () => {
    const e = entwicklung(lang, WELT, ID) as Entwicklung;
    expect(e.linien[0]?.werte).toEqual([0, 0]);
    expect(e.linien).toHaveLength(e.punkte.length);
    expect(e.alle.anzahl).toBe(WELT.regionen.length);
    const alle = WELT.regionen.map((r) => trendBp(lang, WELT, r.id) as number);
    expect(e.alle.preis).toBeGreaterThanOrEqual(Math.min(...alle));
    expect(e.alle.preis).toBeLessThanOrEqual(Math.max(...alle));
  });

  it('Text nennt Richtung und Rendite passend zu den Zahlen', () => {
    const e = entwicklung(lang, WELT, ID) as Entwicklung;
    const mit = (preis: number, miete: number): Entwicklung => ({ ...e, region: { preis, miete } });
    const t = glatt(entwicklungText('Bremen', mit(-320, 2)));
    expect(t).toContain('um 3,2 % gefallen, Mieten bei neuen Verträgen gleich geblieben.');
    expect(renditeText(mit(500, 100))).toMatch(/^Preise laufen den Mieten davon/);
    expect(renditeText(mit(100, 500))).toMatch(/^Mieten laufen den Preisen davon/);
    expect(renditeText(mit(100, 120))).toContain('Gleichschritt');
  });

  it('die Tabelle bleibt auch nach vielen Jahren kurz und behält Anfang und heute', () => {
    const p = regionVerlauf(lang, WELT, ID);
    expect(tabellenPunkte(p)).toEqual(p);
    const viele = Array.from({ length: 122 }, (_, i) => ({ ...(p[0] as (typeof p)[0]), monat: i as never }));
    const t = tabellenPunkte(viele);
    expect(t.length).toBeLessThanOrEqual(13);
    expect([t[0]?.monat, t.at(-1)?.monat]).toEqual([0, 121]);
  });
});
