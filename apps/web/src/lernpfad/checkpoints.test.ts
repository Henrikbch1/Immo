import { aktiveAngebotIds, mitCheckpoint, mitKeyframe, neuesSpiel } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../spiel/welt.ts';
import { anlassText, checkpointZeilen, zeigeCheckpoints } from './checkpoints.ts';

const welt = weltDerApp();
const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt, hilfestufe: 1 });
const id = aktiveAngebotIds(s, s.spieler.regionId)[0] as string;

describe('Checkpoint-Ansicht', () => {
  it('Zeilen mit Datum, Anlass, Objekt und Knopf mit Ziel und Datum, neuester zuerst', () => {
    let kf = mitKeyframe([], s);
    kf = mitCheckpoint(kf, s, { art: 'ENTSCHEIDUNG', befehlTyp: 'besichtigungBuchen', angebotId: id });
    kf = mitCheckpoint(kf, s, { art: 'ENTSCHEIDUNG', befehlTyp: 'beurkunden', angebotId: id });
    const z = checkpointZeilen(kf);
    expect(z.map((x) => x.nr)).toEqual([1, 0]);
    expect(z[0]?.anlass).toBe('vor Beurkundung');
    expect(z[0]?.objekt).toMatch(/^Wohnung, \d+ m², /);
    expect(z[0]?.knopf).toBe('Zurück zum Entscheidungspunkt (Nov. 2026, vor Beurkundung)');
  });

  it('Jahresbeginn und unbekannte Aktionen haben einen Text', () => {
    expect(anlassText({ art: 'JAHRESBEGINN' })).toBe('Jahresbeginn');
    expect(anlassText({ art: 'ENTSCHEIDUNG', befehlTyp: 'merken' })).toBe('vor einer Entscheidung');
  });

  it('nur im Lernmodus bietet die Oberfläche Checkpoints an', () => {
    expect(zeigeCheckpoints(s)).toBe(true);
    expect(zeigeCheckpoints(neuesSpiel({ profilId: 'S1', seed: s.meta.seed, welt }))).toBe(false);
    expect(zeigeCheckpoints(null)).toBe(false);
  });
});
