import { jahrVon, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { imJanuar } from '../abrechnung/testHilfe.ts';
import { debriefAnsicht } from './ansicht.ts';

const januar = imJanuar();
const jahr = jahrVon(januar.uhr.monat) - 1;

function mit(s: Spielstand, jahr: number, teil: Record<string, unknown>): Spielstand {
  const z = s.jahresabschluss[String(jahr)];
  return { ...s, jahresabschluss: { ...s.jahresabschluss, [String(jahr)]: { ...z, ...teil } } } as Spielstand;
}

describe('Debrief: Ansicht', () => {
  it('mit Objekt fünf Karten, ohne Objekt die kurze Sequenz aus Zahlen und Vorsatz', () => {
    expect(debriefAnsicht(januar, jahr)?.karten).toEqual([0, 1, 2, 3, 4]);
    const leer = mit(januar, jahr, {
      schnappschuss: { ...januar.jahresabschluss[String(jahr)]?.schnappschuss, objekte: 0 },
    });
    expect(debriefAnsicht(leer, jahr)?.karten).toEqual([0, 4]);
  });

  it('Unterbrochen: die Sequenz fängt bei der gemerkten Karte an, abgeschlossen bei der ersten', () => {
    expect(debriefAnsicht(mit(januar, jahr, { karte: 3 }), jahr)?.startPosition).toBe(3);
    expect(
      debriefAnsicht(mit(januar, jahr, { karte: 3, debrief: 'UEBERSPRUNGEN' }), jahr)?.startPosition,
    ).toBe(3);
    expect(
      debriefAnsicht(mit(januar, jahr, { karte: 4, debrief: 'ABGESCHLOSSEN' }), jahr)?.startPosition,
    ).toBe(0);
  });

  it('AK-S36-4: der Vorsatz des Vorjahres steht im nächsten Rückblick unter „Was war geplant?“', () => {
    const z = januar.jahresabschluss[String(jahr)];
    const naechstes = {
      ...januar,
      jahresabschluss: {
        ...januar.jahresabschluss,
        [String(jahr)]: { ...z, vorsatz: 'Reserve aufbauen', debrief: 'ABGESCHLOSSEN' },
        [String(jahr + 1)]: {
          ...z,
          jahr: jahr + 1,
          bereitMonat: januar.uhr.monat,
          debrief: 'OFFEN',
          karte: 0,
        },
      },
    } as Spielstand;
    expect(debriefAnsicht(naechstes, jahr + 1)?.geplant).toMatchObject({
      vorjahr: jahr,
      vorsatz: 'Reserve aufbauen',
    });
  });

  it('Vorschläge kommen aus den schwächeren Bereichen, höchstens drei, ohne Gedankenstriche', () => {
    const a = debriefAnsicht(januar, jahr);
    expect(a?.vorschlaege.length).toBeLessThanOrEqual(3);
    expect(JSON.stringify(a)).not.toMatch(/[–—]| · /);
  });

  it('das Raster hat fünf Bereiche mit Begründung und keine Gesamtpunktzahl', () => {
    const r = debriefAnsicht(januar, jahr)?.bericht.raster ?? [];
    expect(r).toHaveLength(5);
    for (const z of r) expect(z.begruendung.length).toBeGreaterThan(10);
    expect(JSON.stringify(r)).not.toMatch(/Punkte|Gesamtnote|Note:/);
  });

  it('ein Jahr ohne Abschluss hat keinen Debrief', () => {
    expect(debriefAnsicht(januar, 1999)).toBeNull();
  });
});
