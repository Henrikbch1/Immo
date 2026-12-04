import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { baueWelt, type RegionStatisch, regionStatisch } from './typen.ts';

function region(id: string, ars: string, preis = 300_000, miete = 1_050): RegionStatisch {
  return {
    id,
    ars,
    name: `Region ${id}`,
    land: 'HB',
    lageklasse: 'B',
    etwPreisCentJeM2: { wert: preis, status: 'BELEGT', stufe: 'GEMEINDE', quelle: 'q' },
    mieteCentJeM2: { wert: miete, status: 'GESCHÄTZT', stufe: 'BUND', quelle: 'p1 × p2' },
  };
}

describe('Welt', () => {
  it('sortiert nach Id; Hash = pruefsumme(regionen), unabhängig von der Eingabereihenfolge', () => {
    const a = region('R02', '04012');
    const b = region('R01', '04011');
    const w = baueWelt([a, b]);
    expect(w.regionen.map((r) => r.id)).toEqual(['R01', 'R02']);
    expect(w.hash).toBe(pruefsumme([b, a]));
    expect(baueWelt([b, a]).hash).toBe(w.hash);
    expect(w.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('jede Wertänderung ändert den Hash', () => {
    const basis = baueWelt([region('R01', '04011')]).hash;
    expect(baueWelt([region('R01', '04011', 300_001)]).hash).not.toBe(basis);
    expect(baueWelt([region('R01', '04011', 300_000, 1_051)]).hash).not.toBe(basis);
  });

  it('lehnt doppelte Ids, ungültige ARS und Nicht-Cent-Werte ab', () => {
    expect(() => baueWelt([region('R01', '04011'), region('R01', '04012')])).toThrow(/doppelt/);
    expect(() => baueWelt([region('R01', '4011')])).toThrow(/ARS/);
    expect(() => baueWelt([region('R03', '032410001001')])).not.toThrow();
    expect(() => baueWelt([region('R01', '04011', 2520.5)])).toThrow(/ganze Zahl/);
    expect(() => baueWelt([region('R01', '04011', 300_000, 0)])).toThrow(/positive/);
  });

  it('regionStatisch findet die Region oder wirft', () => {
    const w = baueWelt([region('R01', '04011')]);
    expect(regionStatisch(w, 'R01').ars).toBe('04011');
    expect(() => regionStatisch(w, 'R99')).toThrow(/nicht Teil der Welt/);
  });

  it('neues Spiel speichert nur den Hash der Welt', () => {
    const w = baueWelt([region('R01', '04011')]);
    const s = neuesSpiel({ profilId: 'S1', seed: 'abc', welt: w });
    expect(s.meta.weltHash).toBe(w.hash);
    expect(JSON.stringify(s)).not.toContain('etwPreisCentJeM2');
    expect(neuesSpiel({ profilId: 'S1', seed: 'abc' }).meta.weltHash).toBeNull();
  });
});
