import { FRIST_ART, type FristCode, fristen } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { imJanuar } from '../abrechnung/testHilfe.ts';
import { ersteEintraege, kalenderAnsicht, kalenderSucheAus } from './ansicht.ts';
import { ART_TEXT, FRIST_TEXT } from './texte.ts';

describe('Kalender-Ansicht', () => {
  it('Suchparameter: nur bekannte Arten und nicht leere Objekte', () => {
    expect(kalenderSucheAus({ art: 'WEG', objekt: 'O1' })).toEqual({ art: 'WEG', objekt: 'O1' });
    expect(kalenderSucheAus({ art: 'GIBTS_NICHT', objekt: '' })).toEqual({});
    expect(kalenderSucheAus({ art: 5 })).toEqual({});
  });

  it('jeder Fristcode hat Titel und Text ohne Gedankenstriche', () => {
    for (const c of Object.keys(FRIST_ART) as FristCode[]) {
      const f = {
        id: c,
        code: c,
        art: FRIST_ART[c],
        monat: 330,
        bekannt: true,
        params: { jahr: 2027 },
      } as never;
      const t = FRIST_TEXT[c];
      expect(t.titel(f), c).toBeTruthy();
      expect(`${t.titel(f)} ${t.text(f)}`, c).not.toMatch(/[–—]| · /);
      expect(ART_TEXT[FRIST_ART[c]]).toBeTruthy();
    }
  });

  it('AK-S40-1: jede Frist des Kerns erscheint genau einmal, nach Monat gruppiert', () => {
    const s = imJanuar();
    const a = kalenderAnsicht(s);
    const ids = a.gruppen.flatMap((g) => g.eintraege.map((e) => e.id));
    expect(ids).toEqual(fristen(s).map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(a.gesamt).toBe(ids.length);
    expect(a.leer).toBe(false);
    for (let i = 1; i < a.gruppen.length; i++) {
      expect((a.gruppen[i]?.monat ?? 0) > (a.gruppen[i - 1]?.monat ?? 0)).toBe(true);
    }
    for (const g of a.gruppen) expect(g.eintraege.every((e) => e.monat === g.monat)).toBe(true);
  });

  it('Filter nach Art und Objekt; Arten zeigen ihre Anzahl', () => {
    const s = imJanuar();
    const alle = kalenderAnsicht(s);
    const abr = kalenderAnsicht(s, { art: 'ABRECHNUNG' });
    expect(abr.gesamt).toBeGreaterThan(0);
    expect(abr.gruppen.every((g) => g.eintraege.every((e) => e.art === 'ABRECHNUNG'))).toBe(true);
    expect(abr.gesamt).toBeLessThan(alle.gesamt);
    expect(alle.arten.find((x) => x.id === 'ABRECHNUNG')?.anzahl).toBe(abr.gesamt);
    expect(kalenderAnsicht(s, { objekt: 'O9' }).gesamt).toBe(0);
    expect(kalenderAnsicht(s, { objekt: 'O9' }).leer).toBe(false);
    expect(alle.objekte).toContain('O1');
  });

  it('Ziele: Abrechnung, Gemeinschaft und Regel ohne Ziel', () => {
    const a = kalenderAnsicht(imJanuar());
    const alle = a.gruppen.flatMap((g) => g.eintraege);
    const nka = alle.find((e) => e.id.startsWith('NKA_FRIST'));
    expect(nka?.ziel).toEqual({ typ: 'abrechnung', objektId: 'O1', jahr: 2027 });
    expect(nka?.sicherheit).toBe('fester Termin');
    const weg = alle.find((e) => e.id.startsWith('WEG_VERSAMMLUNG'));
    expect(weg?.ziel).toEqual({ typ: 'objekt', objektId: 'O1', reiter: 'kosten' });
    expect(alle.find((e) => e.id.startsWith('REGEL_CO2_5A'))?.ziel).toBeNull();
  });

  it('AK-S28-1: Bindungsende ist im Kalender, auch 36 Monate vorher, und führt zum Anschluss-Assistenten', () => {
    const s = standMitDarlehen(weltMit(MPB_GILT), 120 - 36);
    const e = kalenderAnsicht(s)
      .gruppen.flatMap((g) => g.eintraege)
      .find((x) => x.id.startsWith('DARLEHEN_ZINSBINDUNG_ENDE'));
    expect(e?.monat).toBe(s.darlehen.L1?.bindungEnde);
    expect(e?.ziel).toEqual({ typ: 'anschluss', darlehenId: 'L1' });
    expect(e?.zielText).toBe('Zum Anschluss');
  });

  it('ohne Spielzustand mit Fristen ist der Kalender leer', () => {
    const s = imJanuar();
    const leer = kalenderAnsicht({
      ...s,
      mietvertraege: {},
      abrechnungen: {},
      weg: {},
      darlehen: {},
      steuer: { objekte: {}, jahre: {}, bescheide: {} },
    });
    expect(leer.leer).toBe(true);
    expect(leer.gruppen).toEqual([]);
  });
});

describe('Kalender in Portionen (U-04)', () => {
  const g = (monat: number, n: number) =>
    ({
      monat,
      titel: `M${monat}`,
      eintraege: Array.from({ length: n }, (_, i) => ({ id: `${monat}-${i}` })),
    }) as never;

  it('nimmt die ersten Einträge über Monate hinweg und schneidet den letzten Monat an', () => {
    const x = ersteEintraege([g(1, 10), g(2, 20), g(3, 5)], 25);
    expect(x.map((y) => y.eintraege.length)).toEqual([10, 15]);
    expect(ersteEintraege([g(1, 10), g(2, 20)], 30).map((y) => y.eintraege.length)).toEqual([10, 20]);
  });
});
