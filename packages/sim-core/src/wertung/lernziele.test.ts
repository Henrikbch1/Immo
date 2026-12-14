import { describe, expect, it } from 'vitest';
import type { Spielstand } from '../speichern/spielstand.ts';
import { lernzielStand } from './lernziele.ts';

/** Minimaler Stand: nur die Felder, die die Bedingungen von K4 und K5 lesen. */
function stand(
  t: Partial<Record<'abrechnungen' | 'steuer' | 'mietvertraege' | 'befehlslog', unknown>>,
): Spielstand {
  return {
    uhr: { monat: 340 },
    abrechnungen: {},
    steuer: { objekte: {}, jahre: {}, bescheide: {} },
    mietvertraege: {},
    befehlslog: [],
    ...t,
  } as unknown as Spielstand;
}

const ziel = (bedingung: Parameters<typeof lernzielStand>[1][number]['bedingung']) => [
  { id: 'Z', bedingung, sorgfalt: false },
];

describe('Lernziele K4 und K5 (Z19)', () => {
  it('NKA_ZUGEGANGEN: erst mit Zugang, nicht schon mit dem Erstellen', () => {
    const erstellt = stand({ abrechnungen: { a: { jahr: 2027, status: 'ERSTELLT' } } });
    expect(lernzielStand(erstellt, ziel({ typ: 'NKA_ZUGEGANGEN' }))[0]?.erreicht).toBe(false);
    const zu = stand({
      abrechnungen: {
        a: { jahr: 2027, status: 'ZUGEGANGEN', gefordertCent: 50_000, vorauszahlungCent: 45_000 },
      },
    });
    expect(lernzielStand(zu, ziel({ typ: 'NKA_ZUGEGANGEN' }))[0]).toMatchObject({
      erreicht: true,
      begruendung: { code: 'NKA_ZUGEGANGEN', werte: { jahr: 2027, saldoCent: 5_000 } },
    });
  });

  it('STEUERBESCHEID_ERHALTEN: eine Schätzung ohne Erklärung zählt nicht', () => {
    const geschaetzt = stand({
      steuer: {
        jahre: { 2027: { jahr: 2027, status: 'BESCHEID' } },
        bescheide: { b: { jahr: 2027, art: 'SCHAETZUNG', gebucht: true, saldoCent: 98_000 } },
      },
    });
    expect(lernzielStand(geschaetzt, ziel({ typ: 'STEUERBESCHEID_ERHALTEN' }))[0]?.erreicht).toBe(false);
    const erklaert = stand({
      steuer: {
        jahre: { 2027: { jahr: 2027, status: 'BESCHEID', abgegebenMonat: 325 } },
        bescheide: { b: { jahr: 2027, art: 'ERST', gebucht: true, saldoCent: -40_000 } },
      },
    });
    expect(lernzielStand(erklaert, ziel({ typ: 'STEUERBESCHEID_ERHALTEN' }))[0]).toMatchObject({
      erreicht: true,
      begruendung: { code: 'STEUER_BESCHEID', werte: { saldoCent: -40_000 } },
    });
  });

  it('MIETERHOEHUNG: die Erhöhung des Verkäufers zählt nicht, dein Verlangen schon', () => {
    const verkaeufer = stand({
      mietvertraege: { MV1: { id: 'MV1', letzteErhoehung: 309, kaltmieteCent: 28_547 } },
    });
    expect(lernzielStand(verkaeufer, ziel({ typ: 'MIETERHOEHUNG', stand: 'WIRKSAM' }))[0]?.erreicht).toBe(
      false,
    );
    const log = [
      {
        typ: 'mieterhoehungVormerken',
        mvId: 'MV1',
        betragCent: 30_883,
        grundlage: 'VERGLEICHSMIETE_558',
        monat: 328,
      },
    ];
    const verlangt = stand({
      befehlslog: log,
      mietvertraege: {
        MV1: { id: 'MV1', letzteErhoehung: 309, vormerkung: { stand: 'VORGEMERKT', wirksamAb: 331 } },
      },
    });
    expect(lernzielStand(verlangt, ziel({ typ: 'MIETERHOEHUNG', stand: 'VERLANGT' }))[0]?.erreicht).toBe(
      true,
    );
    expect(lernzielStand(verlangt, ziel({ typ: 'MIETERHOEHUNG', stand: 'WIRKSAM' }))[0]?.erreicht).toBe(
      false,
    );
    const wirkt = stand({
      befehlslog: log,
      mietvertraege: { MV1: { id: 'MV1', letzteErhoehung: 331, kaltmieteCent: 30_883 } },
    });
    expect(lernzielStand(wirkt, ziel({ typ: 'MIETERHOEHUNG', stand: 'WIRKSAM' }))[0]).toMatchObject({
      erreicht: true,
      begruendung: { code: 'ERHOEHUNG_WIRKT', werte: { mieteCent: 30_883 } },
    });
  });
});
