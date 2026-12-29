import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Darlehen } from '../bank/typen.ts';
import { einstandCent, type Objekt } from '../bestand/typen.ts';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { marktwertBand } from '../projektion/objektDetail.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { ERTRAG_TEILE, ertragZerlegen, wertVerlauf } from './zerlegung.ts';

const welt = weltMit(MPB_GILT);
let staende: Spielstand[];
beforeAll(() => {
  // Die Testhilfe legt das Darlehen ohne Auszahlung an; hier gehört sie dazu, sonst fehlt das Geld in der Gegenprobe.
  const betrag = cents(8_000_000);
  const roh = standMitDarlehen(welt, 6, { ursprungCent: betrag, restschuldCent: betrag });
  const l = roh.darlehen.L1 as Darlehen;
  const auszahlung = {
    art: 'DARLEHEN_AUSZAHLUNG' as const,
    betragCent: l.ursprungCent,
    darlehenId: 'L1',
    dealId: 'D1',
    monat: roh.objekte.O1?.nlw ?? roh.uhr.monat,
    saldoNachCent: 0,
  };
  const o = { ...(roh.objekte.O1 as Objekt), darlehenIds: ['L1'] };
  const s = monate({ ...roh, objekte: { O1: o }, journal: [...roh.journal, auszahlung] }, welt, 1);
  staende = [s, monate(s, welt, 7), monate(s, welt, 40)];
});

const objekt = (s: Spielstand) => s.objekte.O1 as Objekt;
const teil = (s: Spielstand, t: (typeof ERTRAG_TEILE)[number]) =>
  ertragZerlegen(s, welt, 'O1')?.teile.find((x) => x.teil === t)?.cent ?? Number.NaN;

describe('Ertrag zerlegen (Z26 T5)', () => {
  it('die Teile ergeben den Ertrag auf den Cent: Wert minus Preis plus jede Buchung ohne Kaufpreis und Darlehen', () => {
    for (const s of staende) {
      const z = ertragZerlegen(s, welt, 'O1');
      if (!z) throw new Error('keine Zerlegung');
      expect(z.teile.map((t) => t.teil)).toEqual([...ERTRAG_TEILE]);
      expect(z.teile.reduce((n, t) => n + t.cent, 0)).toBe(z.ertragCent);
      // Gegenprobe ohne die Teile: Eigenkapital in der Wohnung plus alles, was geflossen ist.
      const o = objekt(s);
      const alle = s.journal.filter(
        (b) => b.objektId === 'O1' || b.dealId === o.dealId || o.darlehenIds.includes(b.darlehenId ?? ''),
      );
      const geflossen = alle.reduce((n, b) => n + b.betragCent, 0);
      const schuld = o.darlehenIds.reduce((n, id) => n + (s.darlehen[id]?.restschuldCent ?? 0), 0);
      const punkte = wertVerlauf(s, welt, 'O1');
      const wert = punkte.at(-1)?.wertCent ?? 0;
      expect(z.ertragCent).toBe(wert - schuld + geflossen);
      expect(punkte.at(-1)?.restschuldCent).toBe(schuld);
    }
  });

  it('Miete, Zinsen und Nebenkosten stehen mit dem richtigen Vorzeichen in ihrem Teil', () => {
    const s = staende[2] as Spielstand;
    expect(teil(s, 'MIETE')).toBeGreaterThan(0);
    expect(teil(s, 'ZINS')).toBeLessThan(0);
    expect(teil(s, 'KOSTEN')).toBeLessThan(0);
    expect(teil(s, 'NEBENKOSTEN')).toBeLessThanOrEqual(-objekt(s).knkCent);
    const z = ertragZerlegen(s, welt, 'O1');
    const o = objekt(s);
    const d = s.darlehen[o.darlehenIds[0] as string];
    expect(z?.getilgtCent).toBe((d?.ursprungCent ?? 0) - (d?.restschuldCent ?? 0));
    expect(z?.eingesetztCent).toBe(o.kaufpreisCent + o.knkCent - 8_000_000);
    expect(z?.schnittJeJahrBp).not.toBeNull();
    expect(ertragZerlegen(staende[1] as Spielstand, welt, 'O1')?.schnittJeJahrBp).toBeNull();
  });

  it('der heutige Wert ist die Mitte des Marktwerts im Bestand', () => {
    for (const s of staende) {
      const band = marktwertBand(s, welt, 'O1');
      const wert = wertVerlauf(s, welt, 'O1').at(-1)?.wertCent ?? 0;
      expect(Math.abs((band.vonCent + band.bisCent) / 2 - wert)).toBeLessThanOrEqual(1);
    }
  });

  it('ein verdeckter Mangel ändert nichts, ein behobener zählt beim Einkauf und beim Zustand', () => {
    const s = staende[1] as Spielstand;
    const mit = (status: 'VERDECKT' | 'BEKANNT' | 'ERLEDIGT'): Spielstand => ({
      ...s,
      objekte: {
        ...s.objekte,
        O1: { ...objekt(s), maengel: [{ code: 'FEUCHTE', kostenCent: cents(700_000), status }] },
      },
    });
    const ohne = { ...s, objekte: { ...s.objekte, O1: { ...objekt(s), maengel: [] } } };
    expect(ertragZerlegen(mit('VERDECKT'), welt, 'O1')).toEqual(ertragZerlegen(ohne, welt, 'O1'));
    expect(teil(mit('BEKANNT'), 'EINKAUF')).toBe(teil(ohne, 'EINKAUF') - 700_000);
    expect(teil(mit('BEKANNT'), 'ZUSTAND')).toBe(0);
    expect(teil(mit('ERLEDIGT'), 'ZUSTAND')).toBe(700_000);
    expect(ertragZerlegen(mit('ERLEDIGT'), welt, 'O1')?.ertragCent).toBe(
      ertragZerlegen(ohne, welt, 'O1')?.ertragCent,
    );
  });

  it('Verlauf: je Quartal ein Punkt ab der Übergabe, Schulden steigen nie von selbst', () => {
    const s = staende[2] as Spielstand;
    const p = wertVerlauf(s, welt, 'O1');
    expect(p[0]?.monat).toBe(objekt(s).nlw);
    expect(p.at(-1)?.monat).toBe(s.uhr.monat);
    expect(p[1]?.monat).toBe(plusMonate(objekt(s).nlw, 3));
    fc.assert(
      fc.property(fc.integer({ min: 1, max: p.length - 1 }), (i) => {
        expect(p[i]?.restschuldCent).toBeLessThanOrEqual(p[i - 1]?.restschuldCent ?? 0);
      }),
    );
  });

  it('nach einer Umschuldung bleibt die Schuld davor im Verlauf', () => {
    const s = staende[2] as Spielstand;
    const l = s.darlehen.L1 as Darlehen;
    const umgeschuldet = {
      ...s,
      darlehen: { ...s.darlehen, L1: { ...l, auszahlung: plusMonate(objekt(s).nlw, 24) } },
    };
    expect(wertVerlauf(umgeschuldet, welt, 'O1')).toEqual(wertVerlauf(s, welt, 'O1'));
  });

  it('ohne aufgezeichneten Markt beim Kauf steht die Wertänderung ganz beim Markt', () => {
    const { marktverlauf: _, ...s } = staende[1] as Spielstand;
    const z = ertragZerlegen(s as Spielstand, welt, 'O1');
    expect(teil(s as Spielstand, 'EINKAUF')).toBe(0);
    expect(z?.ertragCent).toBe(ertragZerlegen(staende[1] as Spielstand, welt, 'O1')?.ertragCent);
    expect(einstandCent(objekt(s as Spielstand))).toBeGreaterThan(0);
  });
});
