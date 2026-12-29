import { describe, expect, it } from 'vitest';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { regionVerlauf, type VerlaufPunkt, veraenderungBp } from './verlauf.ts';

const WELT = weltMit(MPB_GILT);
const START = startMitObjekt(WELT);

describe('Preis- und Mietverlauf je Region', () => {
  it('beginnt beim Startwert und hält jedes Quartal einen Stand fest, dazu den heutigen', () => {
    let s = START;
    const gesehen = new Map([[s.uhr.monat, s.regionen.R01?.preisIdx]]);
    for (let i = 0; i < 7; i++) {
      s = monate(s, WELT, 1);
      gesehen.set(s.uhr.monat, s.regionen.R01?.preisIdx);
    }
    const p = regionVerlauf(s, WELT, 'R01');
    expect(p[0]).toMatchObject({ monat: s.meta.startMonat, preisIdx: 10_000, mietIdx: 10_000 });
    expect(p.slice(0, -1).map((x) => (x.monat - s.meta.startMonat) % 3)).toEqual(p.slice(0, -1).map(() => 0));
    expect(p.at(-1)).toMatchObject({ monat: s.uhr.monat, preisIdx: s.regionen.R01?.preisIdx });
    for (const x of p) if (gesehen.has(x.monat)) expect(x.preisIdx).toBe(gesehen.get(x.monat));
    const statisch = WELT.regionen.find((r) => r.id === 'R01');
    expect(p[0]?.preisCentJeM2).toBe(statisch?.etwPreisCentJeM2.wert);
    expect(new Set(p.map((x) => x.monat)).size).toBe(p.length);
  });

  it('ein Spielstand von früher beginnt mit dem heutigen Stand, eine unbekannte Region ist leer', () => {
    const { marktverlauf: _weg, ...alt } = START;
    expect(regionVerlauf(alt, WELT, 'R01')).toEqual([]);
    const s = monate(alt, WELT, 1);
    expect(regionVerlauf(s, WELT, 'R01').map((x) => x.monat)).toEqual([alt.uhr.monat, s.uhr.monat]);
    expect(regionVerlauf(s, WELT, 'R01')[0]?.preisIdx).toBe(alt.regionen.R01?.preisIdx);
    expect(regionVerlauf(s, WELT, 'gibt-es-nicht')).toEqual([]);
  });

  it('der Verlauf ändert sonst nichts am Spiel', () => {
    const ohne = (x: Spielstand) => {
      const { marktverlauf: _weg, ...rest } = x;
      return rest as Spielstand;
    };
    const mit = monate(START, WELT, 4);
    expect(spielstandHash(ohne(monate(ohne(START), WELT, 4)))).toBe(spielstandHash(ohne(mit)));
  });

  it('Veränderung liest zwischen zwei Quartalen geradlinig und reicht nicht vor den Anfang', () => {
    const punkt = (monat: number, preisIdx: number, mietIdx: number) =>
      ({ monat, preisIdx, mietIdx, preisCentJeM2: 0, mieteCentJeM2: 0 }) as VerlaufPunkt;
    const p = [punkt(100, 10_000, 10_000), punkt(103, 11_200, 10_300), punkt(104, 11_200, 10_600)];
    expect(veraenderungBp(p, 4)).toEqual({ preis: 1_200, miete: 600 });
    // Vor zwei Monaten: zwei Drittel des Wegs von 10.000 nach 11.200.
    expect(veraenderungBp(p, 2)).toEqual({
      preis: Math.round((11_200 * 10_000) / 10_800) - 10_000,
      miete: 392,
    });
    expect(veraenderungBp(p, 0)).toEqual({ preis: 0, miete: 0 });
    expect(veraenderungBp(p, 5)).toBeNull();
    expect(veraenderungBp([], 1)).toBeNull();
  });
});
