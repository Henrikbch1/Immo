import { anwenden, type BefehlDaten, befehl, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import { pauseSeit, rueckkehrZeilen, schlusspunkt } from './rueckkehr.ts';

const welt = weltDerApp();
const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), welt);

describe('Wo du warst', () => {
  it('nennt die letzten drei Entscheidungen mit Bezug, die neueste zuerst; Lesen und Merken zählen nicht', () => {
    let s = neuesSpiel({ profilId: 'S1', seed: '5eed0000000000000000000000000017', welt });
    expect(rueckkehrZeilen(s)).toEqual([]);
    const [a, b] = Object.values(s.angebote)
      .filter((x) => x.regionId === s.spieler.regionId)
      .map((x) => x.id);
    if (!a || !b) throw new Error('Angebote fehlen');
    s = tue(s, { typ: 'besichtigungBuchen', angebotId: a });
    s = tue(s, { typ: 'unterlagenAnfordern', angebotId: a });
    s = tue(s, { typ: 'lebenshaltungAnpassen', neuCent: 200_000 });
    s = tue(s, { typ: 'merken', angebotId: b });
    const z = rueckkehrZeilen(s);
    expect(z).toHaveLength(3);
    expect(z[0]?.text).not.toContain(':');
    expect(z[2]?.text).toMatch(/: (Wohnung|Haus) Bremen, \d+\u00a0m²$/);
    expect(z[2]?.monatText).toMatch(/20\d\d$/);
  });

  it('Schlusspunkt: nennt den nächsten Schritt, aber nicht bei offener Entscheidung oder in der Krise', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: '5eed0000000000000000000000000017', welt });
    expect(schlusspunkt(s, welt)).toBe('Such dir im Markt ein Angebot aus');
    const offen = {
      id: 'N9',
      code: 'EREIGNIS' as const,
      monat: s.uhr.monat,
      params: {},
      status: 'OFFEN' as const,
      stoppt: true,
      optionen: [],
    };
    const mitOffener = { ...s, posteingang: { ...s.posteingang, N9: offen } } as unknown as Spielstand;
    expect(schlusspunkt(mitOffener, welt)).toBeNull();
    expect(schlusspunkt({ ...s, krise: { stufe: 'ORANGE' } } as unknown as Spielstand, welt)).toBeNull();
  });

  it('zeigt sich erst nach einer Pause von sechs Stunden', () => {
    const jetzt = new Date(2026, 11, 29, 9, 0);
    expect(pauseSeit(null, jetzt)).toBeNull();
    expect(pauseSeit('kaputt', jetzt)).toBeNull();
    expect(pauseSeit(new Date(2026, 11, 29, 4, 0).toISOString(), jetzt)).toBeNull();
    expect(pauseSeit(new Date(2026, 11, 28, 22, 0).toISOString(), jetzt)).toBe('28. Dezember');
    expect(pauseSeit(new Date(2025, 5, 1, 12, 0).toISOString(), jetzt)).toBe('1. Juni 2025');
  });
});
