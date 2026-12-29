import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { inserateVon, mitNeuemPreis, preisverlauf } from './logik.ts';

const ALLE = vieleAngebote(3_000);
const nach = (a: Angebot, monate: number) =>
  inserateVon(a, SEED, plusMonate(a.eingestellt, monate) as MonthIndex);
const anteil = (liste: Angebot[], f: (a: Angebot) => boolean) =>
  (liste.filter(f).length / liste.length) * 10_000;

describe('Inserate (ZP)', () => {
  it('jedes öffentliche Angebot steht irgendwo, eines ohne Inserat nirgends', () => {
    for (const a of ALLE) {
      const n = nach(a, 0).length;
      if (a.kanal === 'OFFMARKET') expect(n, a.id).toBe(0);
      else expect(n, a.id).toBeGreaterThan(0);
      expect(new Set(nach(a, 6).map((i) => i.plattform)).size).toBe(nach(a, 6).length);
    }
  });

  it('das älteste Inserat nennt immer den echten Beginn und den heutigen Preis', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: ALLE.length - 1 }), fc.integer({ min: 0, max: 14 }), (i, m) => {
        const a = ALLE[i] as Angebot;
        const liste = nach(a, m);
        if (liste.length === 0) return;
        expect(liste[0]?.seit).toBe(a.eingestellt);
        expect(liste[0]?.preisCent).toBe(a.preisCent);
        for (const x of liste) {
          expect(x.seit).toBeGreaterThanOrEqual(a.eingestellt);
          expect(x.seit).toBeLessThanOrEqual(a.eingestellt + m);
        }
      }),
    );
  });

  it('kommt so oft vor, wie die Parameter sagen (auf 3 Punkte genau)', () => {
    const makler = ALLE.filter((a) => a.kanal === 'MAKLER');
    const auf = (p: string) => (a: Angebot) => nach(a, 2).some((i) => i.plattform === p);
    expect(Math.abs(anteil(makler, auf('KLINGELSCHILD')) - pw('inserat.makler.portal'))).toBeLessThan(300);
    expect(Math.abs(anteil(makler, auf('REGIONALZEITUNG')) - pw('inserat.makler.zeitung'))).toBeLessThan(300);
    expect(anteil(makler, auf('MAKLERSEITE'))).toBe(10_000);
    const privat = ALLE.filter((a) => a.kanal === 'PORTAL');
    expect(Math.abs(anteil(privat, auf('KLINGELSCHILD')) - pw('inserat.privat.portal'))).toBeLessThan(400);
    expect(anteil(privat, auf('MAKLERSEITE'))).toBe(0);
  });

  it('Falle: Nach einem halben Jahr geben sich manche weiteren Inserate als frisch aus, vorher keines', () => {
    const weitere = ALLE.filter((a) => nach(a, 6).length > 1);
    const frisch = (m: number) => (a: Angebot) =>
      nach(a, m)
        .slice(1)
        .some((i) => i.seit > a.eingestellt + pw('inserat.verzug.max'));
    expect(anteil(weitere, frisch(2))).toBe(0);
    expect(anteil(weitere, frisch(6))).toBeGreaterThan(2_500);
    expect(anteil(weitere, frisch(6))).toBeLessThan(6_000);
  });

  it('hängt nur von Öffentlichem ab: Ein anderes verdecktes Objekt ändert nichts (INV-09)', () => {
    const [a, b] = ALLE as [Angebot, Angebot];
    const getauscht: Angebot = { ...a, wahr: b.wahr, verkaeufer: b.verkaeufer, expose: b.expose };
    expect(nach(getauscht, 6)).toEqual(nach(a, 6));
  });
});

describe('Preisverlauf (ZP)', () => {
  const basis = ALLE.find((a) => nach(a, 3).length > 1) as Angebot;

  it('ohne Senkung ein Stand, vollständig', () => {
    expect(preisverlauf(basis)).toEqual({
      staende: [{ ab: basis.eingestellt, preisCent: basis.preisCent }],
      vollstaendig: true,
    });
  });

  it('nach zwei Senkungen drei Stände, der letzte ist der heutige Preis', () => {
    let a = basis;
    for (const [m, preis] of [
      [3, 9_000_000],
      [6, 8_500_000],
    ] as const) {
      const monat = plusMonate(a.eingestellt, m) as MonthIndex;
      a = {
        ...a,
        preise: mitNeuemPreis(a, monat, cents(preis)),
        preisCent: cents(preis),
        preisschritt: a.preisschritt + 1,
      };
    }
    const v = preisverlauf(a);
    expect(v.vollstaendig).toBe(true);
    expect(v.staende.map((x) => x.preisCent)).toEqual([basis.preisCent, 9_000_000, 8_500_000]);
    expect(v.staende.map((x) => x.ab - basis.eingestellt)).toEqual([0, 3, 6]);
  });

  it('ältere Spielstände: gesenkt, aber ohne gespeicherten Verlauf heißt unvollständig', () => {
    expect(preisverlauf({ ...basis, preisschritt: 2 }).vollstaendig).toBe(false);
  });

  it('im Monat der Senkung zeigen manche weiteren Inserate noch den alten Preis, danach keines mehr', () => {
    let alt = 0;
    let spaeter = 0;
    for (const a of ALLE) {
      const monat = plusMonate(a.eingestellt, 3) as MonthIndex;
      const neu = cents(a.preisCent - 100_000);
      const g: Angebot = { ...a, preisCent: neu, preisschritt: 1, preise: mitNeuemPreis(a, monat, neu) };
      alt += inserateVon(g, SEED, monat).filter((i) => i.preisCent === a.preisCent).length;
      spaeter += inserateVon(g, SEED, plusMonate(monat, 1) as MonthIndex).filter(
        (i) => i.preisCent !== neu,
      ).length;
    }
    expect(alt).toBeGreaterThan(200);
    expect(spaeter).toBe(0);
  });
});
