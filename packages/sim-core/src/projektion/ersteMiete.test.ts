import { describe, expect, it } from 'vitest';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { ersteMieten } from './ersteMiete.ts';

const welt = weltMit(MPB_GILT);

/** Alle Monate, in denen die Sicht etwas zeigt, mit den Objekten. */
function treffer(s: Spielstand) {
  const von = s.journal[0]?.monat ?? 0;
  const aus: { monat: number; objektId: string }[] = [];
  for (let m = von; m <= s.uhr.monat; m++)
    for (const e of ersteMieten(s, m as never)) aus.push({ monat: m, objektId: e.objektId });
  return aus;
}

describe('Erste Miete', () => {
  it('kommt je Objekt genau einmal, im Monat der ersten Kaltmiete', () => {
    const s = monate(startMitObjekt(welt, undefined, 'MFH'), welt, 8);
    const erste = s.journal.find((b) => b.art === 'MIETE_KALT' && b.objektId === 'O1');
    expect(erste).toBeDefined();
    expect(treffer(s)).toEqual([{ monat: erste?.monat, objektId: 'O1' }]);
  });

  it('zählt die erste Rate mit, auch wenn sie erst im Folgemonat abgeht', () => {
    const s0 = startMitObjekt(welt, undefined, 'MFH');
    const o = s0.objekte.O1;
    if (!o) throw new Error('Objekt fehlt');
    const start = {
      ...s0,
      objekte: { O1: { ...o, darlehenIds: ['L1'] } },
      darlehen: standMitDarlehen(welt, 0).darlehen,
    };
    const gleich = monate(start, welt, 1);
    const spaeter = monate(start, welt, 6);
    const [t] = treffer(spaeter);
    if (!t) throw new Error('keine erste Miete');
    const vorher = ersteMieten(gleich, t.monat as never)[0];
    const nachher = ersteMieten(spaeter, t.monat as never)[0];
    expect(nachher?.rateCent).toBe(-75_000);
    expect(nachher?.rateFolgt).toBe(true);
    expect(nachher?.bleibtCent).toBe((nachher?.mieteCent ?? 0) + (nachher?.kostenCent ?? 0) - 75_000);
    expect(nachher?.kostenCent).toBeLessThan(0);
    // Vor dem Abgang aus dem Darlehen gerechnet, danach aus dem Journal: Der Betrag bleibt gleich.
    expect(vorher).toEqual(nachher);
  });

  it('schweigt bei einem Objekt, das du schon vor Spielbeginn hattest', () => {
    const s = monate(startMitObjekt(welt, undefined, 'MFH'), welt, 8);
    const o = s.objekte.O1;
    if (!o) throw new Error('Objekt fehlt');
    const geerbt = { ...s, objekte: { O1: { ...o, nlw: ((s.journal[0]?.monat ?? 0) - 12) as never } } };
    expect(treffer(geerbt)).toEqual([]);
  });
});
