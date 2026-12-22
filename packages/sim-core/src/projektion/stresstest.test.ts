import { beforeAll, describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { plusMonate } from '../kern/kalender.ts';
import { makroParameter } from '../makro/parameter.ts';
import { schockOverrides } from '../makro/schocks.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import type { Ziel } from '../wertung/typen.ts';
import { zielPrognoseGen } from '../wertung/ziele.ts';
import { liquiditaetsprognose } from './liquiditaetsprognose.ts';
import {
  stressLaeufe,
  stresspfad,
  stresstest,
  stresstestInAbschnitten,
  stressVoreinstellungen,
} from './stresstest.ts';

const welt = weltMit(MPB_GILT);
let s: Spielstand;
beforeAll(() => {
  // Darlehen mit Zinsbindungsende in 12 Monaten, damit der Zinsanstieg den Anschluss trifft.
  s = standMitDarlehen(welt, 24, { bindungEnde: (standMitDarlehen(welt, 24).uhr.monat + 12) as never });
});

const zins = (st: Spielstand) => stressVoreinstellungen(st).filter((a) => a.id === 'ZINS');

describe('Stresstest (03 S-32, AK-S32-1)', () => {
  it('AK-S32-1: der Spielstand ist nachher bitgleich (Hash), der Stresstest verbraucht nichts', () => {
    const vorher = spielstandHash(s);
    const json = JSON.stringify(s);
    stresstest(s, welt, stressVoreinstellungen(s), 4, 12);
    expect(spielstandHash(s)).toBe(vorher);
    expect(JSON.stringify(s)).toBe(json);
  });

  it('gleiche Annahmen und gleiche Pfade ergeben gleiche Bänder', () => {
    const a = stresstest(s, welt, zins(s), 4, 18);
    const b = stresstest(s, welt, zins(s), 4, 18);
    expect(a).toEqual(b);
  });

  it('Bänder sind geordnet (p10 ≤ p50 ≤ p90) und haben einen Wert je Monat', () => {
    const r = stresstest(s, welt, zins(s), 6, 18);
    expect(r.konto).toHaveLength(18);
    for (const b of r.konto) {
      expect(b.p10).toBeLessThanOrEqual(b.p50);
      expect(b.p50).toBeLessThanOrEqual(b.p90);
    }
    expect(r.reichweite.p10).toBeLessThanOrEqual(r.reichweite.p90);
  });

  it('eine Zinsannahme wirkt auf den Anschluss im Bestand: Zinsen und Kontostand verschlechtern sich', () => {
    const basis = stresstest(s, welt, [], 4, 36);
    const stress = stresstest(s, welt, zins(s), 4, 36);
    const ende = (r: typeof basis) => r.konto[r.konto.length - 1]?.p50 as number;
    expect(ende(stress)).toBeLessThan(ende(basis));
    expect(stress.treiber[0]?.id).toBe('ZINS');
    expect(stress.treiber[0]?.wirkungCent).toBeLessThan(0);
    expect(stress.betroffen.map((o) => o.objektId)).toContain('O1');
    expect(stress.betroffen.find((o) => o.objektId === 'O1')?.gruende).toContain('ZINSBINDUNG');
  });

  it('der Marktpfad im Stresstest läuft mit Override; ohne Annahme hat kein Pfad Overrides', () => {
    const ab = (s.uhr.monat + 1) as never;
    const ov = schockOverrides('ZINSSCHOCK', ab, makroParameter().regime.schock);
    expect(ov[0]?.var).toBe('bauzins10');
    const a = stresspfad(s, welt, [], 0, 24);
    const b = stresspfad(s, welt, [{ id: 'X', titel: 'x', overrides: ov }], 0, 24);
    expect(a).toHaveLength(24);
    expect(a).not.toEqual(b);
  });

  it('Mietausfall und Sonderlast senken das Konto um die angenommene Größe', () => {
    const basis = stresspfad(s, welt, [], 0, 6);
    const last = stresspfad(s, welt, [{ id: 'S', titel: 's', overrides: [], sonderlastCent: 500_000 }], 0, 6);
    expect(basis[0]).toBe(last[0]);
    expect((basis[5] as number) - (last[5] as number)).toBe(500_000);
    const ausfall = stresspfad(
      s,
      welt,
      [{ id: 'M', titel: 'm', overrides: [], mietausfallBp: 10_000, mietausfallMonate: 6 }],
      0,
      6,
    );
    expect(ausfall[5]).toBeLessThanOrEqual(basis[5] as number);
  });

  it('in Abschnitten gerechnet ist das Ergebnis bitgleich, der Fortschritt zählt bis zur Gesamtzahl', async () => {
    const a = zins(s);
    let letzte = 0;
    const r = await stresstestInAbschnitten(
      s,
      welt,
      a,
      {
        pause: async () => {},
        fortschritt: (fertig, gesamt) => {
          letzte = fertig;
          expect(gesamt).toBe(stressLaeufe(a, 3));
        },
      },
      3,
      12,
    );
    expect(r).toEqual(stresstest(s, welt, a, 3, 12));
    expect(letzte).toBe(stressLaeufe(a, 3));
  });

  it('gibt nach jedem Monat ab und endet nach einem Abbruch sofort ohne Ergebnis (Nachtlauf P-02)', async () => {
    let pausen = 0;
    const ganz = await stresstestInAbschnitten(
      s,
      welt,
      [],
      {
        pause: () => {
          pausen += 1;
          return undefined;
        },
      },
      3,
      12,
    );
    expect(ganz).not.toBeNull();
    expect(pausen).toBe(3 * 12);
    const abbruch = { aborted: false };
    pausen = 0;
    const r = await stresstestInAbschnitten(
      s,
      welt,
      [],
      {
        abbruch,
        pause: () => {
          pausen += 1;
          if (pausen === 5) abbruch.aborted = true;
          return undefined;
        },
      },
      3,
      12,
    );
    expect(r).toBeNull();
    expect(pausen).toBe(5);
  });

  it('Voreinstellungen: sechs Annahmen aus 03 S-32 mit Stärken aus der Registry', () => {
    const v = stressVoreinstellungen(s);
    expect(v.map((a) => a.id)).toEqual([
      'ZINS',
      'LEERSTAND',
      'MIETAUSFALL',
      'SONDERUMLAGE',
      'WERT',
      'HEIZUNG',
    ]);
    expect(v[0]?.overrides[0]?.wert).toBe(200);
  });

  it('Zeitpunkt der Unterschreitung erscheint, wenn die Annahme das Geld aufzehrt', () => {
    const hart = [{ id: 'H', titel: 'h', overrides: [], sonderlastCent: s.konten.giroCent + 5_000_000 }];
    const r = stresstest(s, welt, hart, 3, 12);
    expect(r.unterschreitungAb).toBeDefined();
    expect(r.reichweite.p50).toBeLessThan(12);
  });

  it('Zahl der Läufe: Hauptlauf, Basis und ein Lauf je Annahme (Grundlage der Laufzeitmessung im Bericht)', () => {
    expect(stressLaeufe([], 12)).toBe(12);
    expect(stressLaeufe(stressVoreinstellungen(s), 12)).toBe(12 * 8);
  });
});

describe('Liquiditätsprognose für S-27', () => {
  it('Band pessimistisch, realistisch, optimistisch über zwölf Monate mit Reserve; hash-neutral', () => {
    const vorher = spielstandHash(s);
    const p = liquiditaetsprognose(s, welt);
    expect(p.monate).toHaveLength(12);
    for (let i = 0; i < 12; i++) {
      expect(p.pessimistischCent[i] as number).toBeLessThanOrEqual(p.realistischCent[i] as number);
      expect(p.realistischCent[i] as number).toBeLessThanOrEqual(p.optimistischCent[i] as number);
    }
    expect(p.reserveCent).toBe(s.einstellungen.reserveSchwelleCent);
    expect(spielstandHash(s)).toBe(vorher);
  });

  it('Reserve-Unterschreitung wird benannt, wenn das Band unter die Schwelle fällt', () => {
    const knapp = { ...s, einstellungen: { ...s.einstellungen, reserveSchwelleCent: 99_000_000_00 } };
    expect(liquiditaetsprognose(knapp, welt).reserveUnterschrittenAb).toBeDefined();
  });
});

describe('Schwankendes Netto (S4, Nachtlauf B-01)', () => {
  const s4 = neuesSpiel({ profilId: 'S4', seed: '00112233445566778899aabbccddeeff' });

  it('Stresstest, Liquiditätsprognose und Zielprognose rechnen auch mit gewürfeltem Netto', () => {
    const r = stresstest(s4, null, [], 6, 12);
    expect(r.konto).toHaveLength(12);
    // Das Einkommen schwankt je Pfad: die Spannweite ist echt.
    expect(r.konto[11]?.p10).toBeLessThan(r.konto[11]?.p90 as number);
    expect(liquiditaetsprognose(s4, null, 6, 3).realistischCent).toHaveLength(6);
    const jetzt = s4.uhr.monat;
    const ziel: Ziel = {
      id: 'Z1',
      art: 'NETTOVERMOEGEN',
      wert: 10_000_000,
      gesetzt: jetzt,
      bis: plusMonate(jetzt, 6),
    };
    expect([...zielPrognoseGen(s4, null, ziel, 2)]).toEqual([1, 2]);
  });

  it('ein neues Spiel nimmt weiter nur einen hexadezimalen Seed, abgeleitete Seeds bleiben der Projektion vorbehalten', () => {
    expect(() => neuesSpiel({ profilId: 'S4', seed: 'abc~stress0' })).toThrow(/hexadezimal/);
    expect(() => neuesSpiel({ profilId: 'S4', seed: 'xyz' })).toThrow(/hexadezimal/);
  });
});
