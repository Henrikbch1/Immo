import { neuesSpiel, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { verwaltungAnsicht } from './ansicht.ts';

const OBJEKT = {
  id: 'O1',
  dealId: 'D1',
  angebotId: 'A1',
  regionId: 'R01',
  kaufpreisCent: 10_000_000,
  knkCent: 0,
  nlw: 322,
  darlehenIds: [],
};
const EINHEIT = { id: 'E1', objektId: 'O1' };

function mitObjekt(): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });
  return {
    ...s,
    objekte: { O1: OBJEKT as never },
    einheiten: { E1: EINHEIT as never },
  };
}

describe('Verwaltung selbst oder abgeben', () => {
  it('ohne Objekt gibt es keine Ansicht', () => {
    expect(verwaltungAnsicht(neuesSpiel({ profilId: 'S1', seed: 'ab' }), 'O1')).toBeNull();
  });

  it('zeigt Selbst und drei Rollen, „Selbst“ gilt zuerst, Kosten wachsen mit der Rolle', () => {
    const a = verwaltungAnsicht(mitObjekt(), 'O1');
    expect(a?.zeilen.map((z) => z.id)).toEqual(['SELBST', 'HAUSVERWALTUNG', 'MIETVERWALTUNG', 'SEV']);
    expect(a?.zeilen.filter((z) => z.gilt).map((z) => z.id)).toEqual(['SELBST']);
    expect(a?.zeilen[0]?.honorarText).toBe('kein Honorar');
    const hv = a?.zeilen[1];
    expect(hv?.honorarCent).toBeGreaterThan(0);
    expect(hv?.apBedarf).toBeLessThan(a?.zeilen[0]?.apBedarf ?? 0);
    expect(hv?.apFreiDelta).toBeGreaterThan(0);
    expect(a?.hinweis).toContain('Spielmechanik');
    expect(a?.vertrag).toBeNull();
  });

  it('mit Vertrag gilt die Rolle, Kündigen erst nach der Mindestlaufzeit', () => {
    const s = mitObjekt();
    const d = { rolle: 'SEV' as const, qualitaetBp: 7_000, beginn: s.uhr.monat, vertragBis: s.uhr.monat + 5 };
    const mit = { ...s, zeit: { ...s.zeit, delegiert: { O1: d as never } } };
    const a = verwaltungAnsicht(mit, 'O1');
    expect(a?.zeilen.find((z) => z.gilt)?.id).toBe('SEV');
    expect(a?.vertrag?.kuendbar).toBe(false);
    const spaeter = { ...mit, uhr: { ...mit.uhr, monat: s.uhr.monat + 6 } };
    expect(
      verwaltungAnsicht({ ...mit, uhr: spaeter.uhr as Spielstand['uhr'] }, 'O1')?.vertrag?.kuendbar,
    ).toBe(true);
  });

  it('keine Gedankenstriche und keine Mittelpunkte in den Texten', () => {
    const a = verwaltungAnsicht(mitObjekt(), 'O1');
    const alle = JSON.stringify(a);
    expect(alle).not.toMatch(/[–—·]/);
  });
});

describe('Folgentext im Beauftragen-Dialog', () => {
  it('sagt „bleibt gleich“ statt „+0“', async () => {
    const { folgenText } = await import('./Delegation.tsx');
    expect(folgenText(0, 5_000, 0)).toBe(
      'Deine freien AP bleiben gleich, du zahlst 50 € im Monat, und die Fehlerrate je Abrechnungsposition bleibt gleich.',
    );
    expect(folgenText(2, 5_000, -150)).toMatch(
      /^Du gewinnst 2 AP im Monat, .* sinkt um 1,5 Prozentpunkte\.$/,
    );
  });
});
