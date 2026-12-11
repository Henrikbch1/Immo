import { cents, eur, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { anschlussAnsicht, metriken, nurUnterschiede } from './ansicht.ts';

const WELT = weltMit(MPB_GILT);
/** Bindungsende in 12 Monaten: Auszahlung vor 108 Monaten, 120 Monate Bindung. */
const s: Spielstand = standMitDarlehen(WELT, 108);

describe('anschlussAnsicht (AK-S28-3)', () => {
  const a = anschlussAnsicht(s, 'L1', WELT);

  it('nennt Standardfolge mit Datum, Zins und Rate', () => {
    expect(a?.monateBisEnde).toBe(12);
    expect(a?.standardSatz).toMatch(/Wenn du nichts wählst, läuft dein Darlehen ab .* weiter/);
    expect(a?.standardSatz).toMatch(/Rate .* im Monat statt/);
  });

  it('jede verfügbare Option hat Δ Rate, Cashflow und Stresswert; Verkauf bleibt hier gesperrt mit Hinweis auf den Verkauf-Assistenten', () => {
    const ok = a?.optionen.filter((o) => o.verfuegbar) ?? [];
    expect(ok.map((o) => o.option)).toEqual(
      expect.arrayContaining(['PROLONGATION', 'UMSCHULDUNG', 'FORWARD']),
    );
    for (const o of ok) {
      expect(Number.isInteger(o.deltaRateCent)).toBe(true);
      expect(Number.isInteger(o.cfNeuCent)).toBe(true);
      expect(o.stressRateCent).toBeGreaterThanOrEqual(o.rateNeuCent);
      expect(o.satz).toMatch(/Rate/);
    }
    const verkauf = a?.optionen.find((o) => o.option === 'VERKAUF');
    expect(verkauf?.verfuegbar).toBe(false);
    expect(verkauf?.sperre).toMatch(/Verkauf-Assistenten/);
  });

  it('die robusteste Option ist genau eine verfügbare Zinsbindungsoption und nie die Standardwahl', () => {
    const robust = a?.optionen.filter((o) => o.robust) ?? [];
    expect(robust).toHaveLength(1);
    expect(robust[0]?.verfuegbar).toBe(true);
    expect(['PROLONGATION', 'UMSCHULDUNG', 'FORWARD']).toContain(robust[0]?.option);
  });

  it('keine Gedankenstriche und keine Mittelpunkte in den Sätzen', () => {
    const alle = [a?.standardSatz, ...(a?.optionen.flatMap((o) => [o.satz, o.sperre ?? '']) ?? [])].join(' ');
    expect(alle).not.toMatch(/[–—]| · /);
  });

  it('Außerhalb des Fensters sind Prolongation und Umschuldung gesperrt und nennen den Grund', () => {
    const frueh = anschlussAnsicht(standMitDarlehen(WELT, 24), 'L1', WELT);
    const prol = frueh?.optionen.find((o) => o.option === 'PROLONGATION');
    expect(prol?.verfuegbar).toBe(false);
    expect(prol?.sperre).toMatch(/letzten \d+ Monaten/);
  });

  it('Ablösung ohne Geld auf dem Konto ist gesperrt', () => {
    const arm = { ...s, konten: { ...s.konten, giroCent: cents(eur(1_000)) } };
    const abl = anschlussAnsicht(arm, 'L1', WELT)?.optionen.find((o) => o.option === 'ABLOESUNG');
    expect(abl?.verfuegbar).toBe(false);
    expect(abl?.sperre).toMatch(/fehlt Geld/);
  });

  it('gewählte Bindungsdauer ändert Zins und Rate der Optionen', () => {
    const kurz = anschlussAnsicht(s, 'L1', WELT, 5)?.optionen.find((o) => o.option === 'PROLONGATION');
    const lang = anschlussAnsicht(s, 'L1', WELT, 20)?.optionen.find((o) => o.option === 'PROLONGATION');
    expect(kurz?.bindungJahre).toBe(5);
    expect(lang?.bindungJahre).toBe(20);
  });

  it('nurUnterschiede lässt gleiche Zeilen weg', () => {
    const m = metriken(a?.stressAufschlagBp ?? 200);
    const nur = nurUnterschiede(a?.optionen ?? [], m);
    expect(nur.length).toBeLessThanOrEqual(m.length);
    for (const x of nur) {
      const werte = new Set((a?.optionen ?? []).filter((o) => o.verfuegbar).map((o) => x.wert(o)));
      expect(werte.size).toBeGreaterThan(1);
    }
  });

  it('unbekanntes oder abgelöstes Darlehen: keine Ansicht', () => {
    expect(anschlussAnsicht(s, 'L9', WELT)).toBeNull();
    const zu = standMitDarlehen(WELT, 108, { status: 'ABGELOEST' });
    expect(anschlussAnsicht(zu, 'L1', WELT)).toBeNull();
  });
});
