import { neuesSpiel, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { objektName } from '../../spiel/namen.ts';
import {
  chronikEintraege,
  chronikSucheAus,
  filtereChronik,
  gruppiereNachMonat,
  lockerung,
} from './ansicht.ts';

const SEED = '00112233445566778899aabbccddeeff';

function start(): Spielstand {
  return neuesSpiel({ profilId: 'S1', seed: SEED });
}

/** Spielstand mit den Pflichtereignissen aus AK-S10-1 (ohne Verkauf, den das Spiel noch nicht kennt). */
function mitPflichtereignissen(): Spielstand {
  const s = start();
  const m = s.uhr.monat;
  return {
    ...s,
    journal: [
      ...s.journal,
      { monat: m, art: 'KAUFPREIS', betragCent: -15_000_000, saldoNachCent: 0, objektId: 'O1' },
      { monat: m, art: 'DARLEHEN_AUSZAHLUNG', betragCent: 12_000_000, saldoNachCent: 0, objektId: 'O1' },
    ],
    posteingang: {
      ...s.posteingang,
      'MIETVERTRAG_BEGINNT-x': {
        id: 'MIETVERTRAG_BEGINNT-x',
        code: 'MIETVERTRAG_BEGINNT',
        monat: m,
        params: { objektId: 'O1' },
        gelesen: true,
        stoppt: false,
        status: 'INFO',
      },
      'MIETER_AUSZUG-x': {
        id: 'MIETER_AUSZUG-x',
        code: 'MIETER_AUSZUG',
        monat: m,
        params: { objektId: 'O1' },
        gelesen: true,
        stoppt: false,
        status: 'INFO',
      },
    },
    projekte: {
      P1: { id: 'P1', objektId: 'O1', abnahmeMonat: m, kostenCent: 500_000, mehrkostenCent: 0 } as never,
    },
  };
}

describe('Chronik (S-10)', () => {
  it('leerer Anfang: nur wenige Einträge, kein Absturz', () => {
    expect(chronikEintraege(start()).every((e) => e.titel.length > 0)).toBe(true);
  });

  it('AK-S10-1: Kauf, Kreditabschluss, Einzug, Auszug und Sanierungsende erscheinen immer', () => {
    const s = mitPflichtereignissen();
    const titel = chronikEintraege(s).map((e) => e.titel);
    expect(titel).toContain(`Kauf: ${objektName(s, 'O1')}`);
    expect(titel).toContain('Kreditabschluss: Darlehen ausgezahlt');
    expect(titel).toContain('Einzug eines Mieters');
    expect(titel).toContain('Auszug eines Mieters');
    expect(titel).toContain('Sanierung abgenommen');
  });

  it('filtert nach Art und Objekt, sucht im Text und gruppiert nach Monat', () => {
    const alle = chronikEintraege(mitPflichtereignissen());
    expect(filtereChronik(alle, { typ: 'STATUS' }).length).toBe(5);
    expect(filtereChronik(alle, { objekt: 'O9' })).toEqual([]);
    expect(filtereChronik(alle, { suche: 'einzug' }).map((e) => e.titel)).toEqual(['Einzug eines Mieters']);
    const gruppen = gruppiereNachMonat(alle);
    expect(gruppen.length).toBeGreaterThanOrEqual(1);
    expect(gruppen[0]?.eintraege.every((e) => e.monat === gruppen[0]?.monat)).toBe(true);
  });

  it('Filter ohne Treffer: Lockerungsvorschlag nennt die Anzahl', () => {
    const alle = chronikEintraege(mitPflichtereignissen());
    const f = { typ: 'STATUS' as const, suche: 'gibtesnicht' };
    expect(filtereChronik(alle, f)).toEqual([]);
    expect(lockerung(alle, f)).toBe('Ohne den Suchbegriff gibt es 5 Einträge.');
    expect(lockerung([], f)).toBeNull();
    // Nur „bis“ gesetzt: der Zeitraum wird trotzdem gelockert.
    const frueh = { bis: 1990 };
    expect(filtereChronik(alle, frueh)).toEqual([]);
    expect(lockerung(alle, frueh)).toBe(`Ohne den Zeitraum gibt es ${alle.length} Einträge.`);
  });

  it('Suchparameter werden geprüft', () => {
    expect(chronikSucheAus({ typ: 'EREIGNIS', von: '2030', bis: 2035, suche: ' x ', objekt: 'O1' })).toEqual({
      typ: 'EREIGNIS',
      von: 2030,
      bis: 2035,
      suche: 'x',
      objekt: 'O1',
    });
    expect(chronikSucheAus({ typ: 'quatsch', von: 'abc', suche: '  ' })).toEqual({});
  });

  it('AK-S10-2: Suche über 20 Spieljahre unter 200 ms', () => {
    const s0 = start();
    const journal = [...s0.journal];
    const posteingang: Spielstand['posteingang'] = { ...s0.posteingang };
    // 240 Monate mit großen Buchungen, Einzügen und Auszügen, dazu Kaufbuchungen: weit mehr als ein echtes Spiel schreibt.
    for (let i = 0; i < 240; i++) {
      const monat = (s0.uhr.monat + i) as never;
      journal.push({ monat, art: 'SONDERUMLAGE', betragCent: -250_000, saldoNachCent: 0, objektId: 'O1' });
      journal.push({ monat, art: 'KAUFPREIS', betragCent: -9_000_000, saldoNachCent: 0, objektId: `O${i}` });
      for (const code of ['MIETVERTRAG_BEGINNT', 'MIETER_AUSZUG'] as const)
        posteingang[`${code}-${i}`] = {
          id: `${code}-${i}`,
          code,
          monat,
          params: { objektId: 'O1' },
          gelesen: true,
          stoppt: false,
          status: 'INFO',
        };
    }
    const s: Spielstand = {
      ...s0,
      journal,
      posteingang,
      uhr: { ...s0.uhr, monat: (s0.uhr.monat + 239) as never },
    };
    const alle = chronikEintraege(s);
    expect(alle.length).toBeGreaterThan(900);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) filtereChronik(alle, { suche: 'auszug', typ: 'STATUS' });
    const ms = (performance.now() - t0) / 20;
    expect(ms).toBeLessThan(200);
  });

  it('keine Gedankenstriche und keine Mittelpunkte in den Texten', () => {
    const alle = JSON.stringify(chronikEintraege(mitPflichtereignissen()));
    expect(alle).not.toMatch(/[–—·]/);
  });
});
