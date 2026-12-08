import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { anwenden, befehl, validieren } from '../befehle/befehle.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { sondertilgungMoeglich, stFrei, stRecht } from './sondertilgung.ts';
import type { Darlehen } from './typen.ts';
import { vfe, wiederanlageZins } from './vfe.ts';

const WELT = weltMit();

/** Darlehen, dessen Rate genau den Monatszins deckt (keine Tilgung): der Restbetrag bleibt für Handrechnungen konstant. */
function nurZins(sollzinsBp: number, restschuld: number, rest: number, monat: number): Darlehen {
  return {
    id: 'L9',
    bankId: 'B1',
    dealId: 'D1',
    objektId: 'O1',
    ursprungCent: cents(restschuld),
    restschuldCent: cents(restschuld),
    sollzinsBp: bp(sollzinsBp),
    anfTilgungBp: bp(0),
    rateCent: cents(Math.round((restschuld * sollzinsBp) / 120_000)),
    bindungEnde: (monat + rest) as MonthIndex,
    auszahlung: (monat - 12) as MonthIndex,
    status: 'AUSGEZAHLT',
  };
}

describe('VFE (Golden an zwei Handfällen, Näherung Zinsmargenschaden)', () => {
  it('Fall 1: 10.000 €, 12 Monate, Sollzins 4 %, Wiederanlage 3 %: 98,39 €', () => {
    const d = nurZins(400, eur(100_000), 12, 300);
    const r = vfe(d, eur(10_000), 300 as MonthIndex, bp(300));
    expect(r.betragCent).toBe(9_839);
    expect(r.restMonate).toBe(12);
    expect(r.margeBp).toBe(100);
    expect(r.explain.wert).toBe(9_839);
    expect(r.explain.vereinfachungen).toContain('vfeNaeherung');
  });

  it('Fall 2: 5.000 €, 24 Monate, Marge 2 Pp. bei Wiederanlage 2 %: 195,90 € (zwei Jahresposten)', () => {
    const d = nurZins(400, eur(100_000), 24, 300);
    const r = vfe(d, eur(5_000), 300 as MonthIndex, bp(200));
    expect(r.betragCent).toBe(19_590);
    expect(r.explain.herleitung.map((p) => p.wert)).toEqual([9_893, 9_697]);
  });

  it('keine Entschädigung ohne Marge, ohne Restlaufzeit und ohne Betrag', () => {
    const d = nurZins(400, eur(100_000), 12, 300);
    expect(vfe(d, eur(10_000), 300 as MonthIndex, bp(400)).betragCent).toBe(0);
    expect(vfe(d, eur(10_000), 312 as MonthIndex, bp(100)).betragCent).toBe(0);
    expect(vfe(d, cents(0), 300 as MonthIndex, bp(100)).betragCent).toBe(0);
  });

  it('Wiederanlagezins ist der Bauzins minus Abschlag, nie negativ', () => {
    expect(wiederanlageZins(bp(430))).toBe(430 - pw('bank.vfe.wiederanlageAbschlagBp'));
    expect(wiederanlageZins(bp(10))).toBe(0);
  });
});

describe('Sondertilgung (INV-13, INV-05)', () => {
  const s = standMitDarlehen(WELT, 6);
  const d = s.darlehen.L1 as Darlehen;
  const monat = s.uhr.monat;
  const w = bp(300);

  it('Recht = 5 % des Ursprungs je Darlehensjahr, abzüglich des Genutzten', () => {
    expect(stRecht(d)).toBe(eur(7_500));
    expect(stFrei({ ...d, stGenutztCent: eur(2_000) })).toBe(eur(5_500));
  });

  it('innerhalb des Rechts kostenlos, darüber nur mit Entschädigung größer null', () => {
    const innen = sondertilgungMoeglich(d, eur(7_500), monat, w);
    expect(innen.ok && innen.vfe.betragCent).toBe(0);
    const ueber = sondertilgungMoeglich(d, eur(20_000), monat, w);
    expect(ueber.ok).toBe(true);
    if (ueber.ok) {
      expect(ueber.freiCent).toBe(eur(7_500));
      expect(ueber.ueberRechtCent).toBe(eur(12_500));
      expect(ueber.vfe.betragCent).toBeGreaterThan(0);
    }
  });

  it('über dem Recht ohne Marge (Zinsen gestiegen) wird abgelehnt, nie gratis angenommen (INV-13)', () => {
    const e = sondertilgungMoeglich(d, eur(20_000), monat, bp(900));
    expect(e).toMatchObject({ ok: false, code: 'UEBER_RECHT' });
  });

  it('nach dem Bindungsende und mit ordentlichem Kündigungsrecht kostenlos', () => {
    const spaet = sondertilgungMoeglich(d, eur(100_000), (d.bindungEnde + 1) as MonthIndex, w);
    expect(spaet.ok && spaet.vfe.betragCent).toBe(0);
    const alt = { ...d, auszahlung: (monat - 140) as MonthIndex, bindungEnde: (monat + 24) as MonthIndex };
    const kuendbar = sondertilgungMoeglich(alt, eur(100_000), monat, w);
    expect(kuendbar.ok && kuendbar.vfe.betragCent).toBe(0);
  });

  it('ungültiger Betrag oder Status wird abgelehnt', () => {
    expect(sondertilgungMoeglich(d, cents(0), monat, w)).toMatchObject({
      ok: false,
      code: 'BETRAG_UNGUELTIG',
    });
    expect(sondertilgungMoeglich(d, eur(200_000), monat, w)).toMatchObject({
      ok: false,
      code: 'BETRAG_UNGUELTIG',
    });
    expect(sondertilgungMoeglich({ ...d, status: 'ZUGESAGT' }, eur(1_000), monat, w)).toMatchObject({
      ok: false,
      code: 'DARLEHEN_STATUS',
    });
  });

  it('Befehl bucht Tilgung und Entschädigung, senkt die Restschuld und verbraucht das Recht', () => {
    const vorher = s.konten.giroCent;
    const x = tue(s, WELT, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(10_000) });
    const n = x.darlehen.L1 as Darlehen;
    expect(n.restschuldCent).toBe(eur(140_000));
    expect(n.stGenutztCent).toBe(eur(7_500));
    const neu = x.journal.slice(s.journal.length);
    const tilg = neu.find((b) => b.art === 'TILGUNG');
    const zins = neu.find((b) => b.art === 'ZINS_DARLEHEN');
    expect(tilg?.betragCent).toBe(-eur(10_000));
    expect(zins?.betragCent ?? 0).toBeLessThan(0);
    expect(zins?.ursache?.typ).toBe('BEFEHL');
    expect(x.konten.giroCent).toBe(vorher + (tilg?.betragCent ?? 0) + (zins?.betragCent ?? 0));
    // Zweiter Versuch im selben Jahr: das Recht ist verbraucht, alles darüber kostet.
    const zweit = sondertilgungMoeglich(n, eur(1_000), x.uhr.monat, w);
    expect(zweit.ok && zweit.vfe.betragCent).toBeGreaterThan(0);
  });

  it('Befehl ohne Geld wird abgelehnt', () => {
    const arm = { ...s, konten: { ...s.konten, giroCent: eur(100) } };
    const f = validieren(
      arm,
      befehl(arm, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(5_000) }),
      WELT,
    );
    expect(f?.code).toBe('GELD_FEHLT');
  });

  it('INV-05 als Property: Σ Tilgung plus Sondertilgung höchstens Auszahlung, Restschuld nie negativ', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 100, max: 60_000 }), { minLength: 1, maxLength: 8 }),
        (euros) => {
          let x = s;
          for (const e of euros) {
            const f = validieren(
              x,
              befehl(x, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(e) }),
              WELT,
            );
            if (f === null)
              x = anwenden(
                x,
                befehl(x, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(e) }),
                WELT,
              );
          }
          const tilgung = x.journal
            .filter((b) => b.art === 'TILGUNG' && b.darlehenId === 'L1')
            .reduce((a, b) => a - b.betragCent, 0);
          const rest = (x.darlehen.L1 as Darlehen).restschuldCent;
          expect(rest).toBeGreaterThanOrEqual(0);
          expect(tilgung).toBeLessThanOrEqual(eur(150_000) - rest);
        },
      ),
      { numRuns: 25 },
    );
  });
});
