import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { STARTPROFIL_IDS } from '../spieler/startprofile.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { BEWEGUNGS_POSTEN, monatsbericht } from './monatsbericht.ts';

const WELT = weltMit(MPB_GILT);

function summeArten(s: Spielstand, monat: number, arten: string[]): number {
  return s.journal
    .filter((b) => b.monat === monat && arten.includes(b.art))
    .reduce((x, b) => x + b.betragCent, 0);
}

describe('monatsbericht (AK-S07-1, INV-04, INV-35)', () => {
  const s = monate(startMitObjekt(WELT), WELT, 8);
  const ersterMonat = s.meta.startMonat;

  it('Anfang + Σ Posten = Ende = Girokonto am Monatsende, für jeden gespielten Monat', () => {
    for (let m = ersterMonat; m < s.uhr.monat; m++) {
      const b = monatsbericht(s, m as MonthIndex);
      const summe = b.bewegung.reduce((x, z) => x + z.wert.wert, 0);
      expect(b.kopf.anfang.wert + summe).toBe(b.kopf.ende.wert);
      expect(b.kopf.delta.wert).toBe(summe);
      const abschluss = s.historie.find((h) => h.monat === m);
      expect(b.kopf.ende.wert).toBe(abschluss?.kontostandCent);
      if (m > ersterMonat) {
        expect(b.kopf.anfang.wert).toBe(monatsbericht(s, (m - 1) as MonthIndex).kopf.ende.wert);
      }
    }
  });

  it('Posten in der Reihenfolge des Wasserfalls; jeder Posten mit Wert hat Ursachen aus dem Journal', () => {
    const b = monatsbericht(s, (s.uhr.monat - 2) as MonthIndex);
    expect(b.bewegung.map((z) => z.posten)).toEqual([...BEWEGUNGS_POSTEN]);
    for (const z of b.bewegung) {
      if (z.wert.wert !== 0) expect(z.ursachen.length).toBeGreaterThan(0);
      const sum = z.ursachen.reduce((x, u) => x + (u.typ === 'BUCHUNG' ? u.betragCent : 0), 0);
      expect(sum).toBe(z.wert.wert);
    }
  });

  it('Mieten, Hausgeld und Sparrate stimmen mit den Buchungsarten überein', () => {
    const m = s.uhr.monat - 2;
    const b = monatsbericht(s, m as MonthIndex);
    const wert = (p: string) => b.bewegung.find((z) => z.posten === p)?.wert.wert;
    expect(wert('MIETEN')).toBe(summeArten(s, m, ['MIETE_KALT', 'BK_VORAUSZAHLUNG']));
    expect(wert('HAUSGELD')).toBe(
      summeArten(s, m, ['HAUSGELD_UMLAGEF', 'HAUSGELD_NICHT_UMLAGEF', 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG']),
    );
    expect(wert('MIETEN')).toBeGreaterThan(0);
    expect(wert('HAUSGELD')).toBeLessThan(0);
    // Sparrate = Gehalt minus Lebenshaltung
    expect(wert('SPARRATE')).toBe(summeArten(s, m, ['GEHALT']) + summeArten(s, m, ['LEBENSHALTUNG']));
  });

  it('Treuhand fließt nie ein (INV-24)', () => {
    const m = (s.uhr.monat - 2) as MonthIndex;
    const mit: Spielstand = { ...s, konten: { ...s.konten, treuhand: { MV1: 9_999_999_00 } } };
    expect(monatsbericht(mit, m)).toEqual(monatsbericht(s, m));
  });

  it('Kennzahlzeilen nur bei Änderung; Rest als „unverändert“ gezählt', () => {
    for (let m = ersterMonat + 1; m < s.uhr.monat; m++) {
      const b = monatsbericht(s, m as MonthIndex);
      for (const k of b.kennzahlen) expect(k.delta.wert).not.toBe(0);
      expect(b.kennzahlen.length + b.unveraendert).toBeGreaterThan(0);
    }
  });

  it('Property: über beliebige Profile und Spiellängen gilt Anfang + Σ = Ende', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...STARTPROFIL_IDS),
        fc.integer({ min: 1, max: 9 }),
        fc.stringMatching(/^[0-9a-f]{8}$/),
        (profil, n, seed) => {
          let x = neuesSpiel({ profilId: profil, seed, welt: WELT });
          x = monate(x, WELT, n);
          for (let m = x.meta.startMonat; m <= x.uhr.monat; m++) {
            const b = monatsbericht(x, m as MonthIndex);
            expect(b.kopf.anfang.wert + b.bewegung.reduce((a, z) => a + z.wert.wert, 0)).toBe(
              b.kopf.ende.wert,
            );
          }
        },
      ),
      { numRuns: 15 },
    );
  });

  it('Auffälliges und Routine getrennt: Mietrückstand ist auffällig; Routine gebündelt', () => {
    let x = startMitObjekt(WELT);
    // Schlechter Zahler, damit ein Zahlungsausfall vorkommt.
    const m = x.mieter['M-O1'] as Spielstand['mieter'][string];
    x = {
      ...x,
      mieter: { ...x.mieter, 'M-O1': { ...m, latent: { ...m.latent, zahlungsneigungBp: 0 as never } } },
    };
    x = monate(x, WELT, 36);
    const mitFehlt = [...Array(36).keys()]
      .map((i) => monatsbericht(x, (x.uhr.monat - 1 - i) as MonthIndex))
      .find((b) => b.auffaellig.some((a) => a.code === 'MIETE_FEHLT'));
    expect(mitFehlt).toBeDefined();
    expect(mitFehlt?.routine.some((r) => r.code === 'MIETE_FEHLT')).toBe(false);
  });

  it('Fehlt Miete gegenüber dem Vormonat, nennt die Mieten-Kennzahl die Nachricht MIETE_FEHLT als Grund', () => {
    let x = startMitObjekt(WELT);
    const m = x.mieter['M-O1'] as Spielstand['mieter'][string];
    x = {
      ...x,
      mieter: { ...x.mieter, 'M-O1': { ...m, latent: { ...m.latent, zahlungsneigungBp: 0 as never } } },
    };
    x = monate(x, WELT, 36);
    const berichte = [...Array(35).keys()].map((i) => monatsbericht(x, (x.uhr.monat - 1 - i) as MonthIndex));
    // Ab Z9 kann die Miete auch durch Auszug sinken (Mieter kündigt); gemeint sind die Monate mit ausbleibender Zahlung.
    const mitRueckgang = berichte
      .filter((b) => b.auffaellig.some((a) => a.code === 'MIETE_FEHLT'))
      .map((b) => b.kennzahlen.find((k) => k.wert.schluessel === 'monatsbericht.mieten'))
      .filter((k) => k !== undefined && k.delta.wert < 0);
    expect(mitRueckgang.length).toBeGreaterThan(0);
    for (const k of mitRueckgang) expect(k?.grund).toMatchObject({ typ: 'NACHRICHT' });
  });

  it('Demnächst enthält den Review erst im Fenster; Vorgänge nennen offene Käufe und Inserate', () => {
    const fruehe = monatsbericht(s, s.objekte.O1?.nlw as number as MonthIndex);
    expect(fruehe.demnaechst.some((t) => t.code === 'REVIEW')).toBe(false);
    const nahe = monatsbericht(s, ((s.review.O1?.faellig as number) - 2) as MonthIndex);
    expect(nahe.demnaechst.some((t) => t.code === 'REVIEW' && t.id === 'O1')).toBe(true);
    expect(pw('review.nachMonaten')).toBe(12);
  });
});
