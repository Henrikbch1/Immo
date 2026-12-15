import { monthIndex, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import { archivEintraege, filtere } from './ansicht.ts';

const s0 = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: weltDerApp() });
const M = s0.uhr.monat;

describe('Archiv (Z20 T9)', () => {
  it('sammelt Rückblicke, fällige Kauf-Rückblicke und Notizen, neueste zuerst', () => {
    const s: Spielstand = {
      ...s0,
      jahresabschluss: {
        ...s0.jahresabschluss,
        2025: {
          debrief: 'ABGESCHLOSSEN',
          vorsatz: 'Mehr Reserve halten.',
          vorsatzMonat: monthIndex(2025, 12),
        } as never,
      },
      review: {
        O1: { faellig: M, gesehen: true, notiz: 'Leerstand unterschätzt.' },
        O2: { faellig: (M + 5) as never, gesehen: false },
      },
      tagebuch: [{ monat: M, text: 'Zinsbindung länger wählen?' }],
    };
    const e = archivEintraege(s, (id) => `Objekt ${id}`);
    expect(e.map((x) => x.art)).toEqual(['REVIEW', 'TAGEBUCH', 'DEBRIEF']);
    expect(e.find((x) => x.art === 'DEBRIEF')?.text).toBe('Vorsatz: Mehr Reserve halten.');
    expect(filtere(e, 'leerstand')).toHaveLength(1);
    expect(filtere(e, 'reserve RUCKBLICK')).toHaveLength(1);
    expect(filtere(e, 'Rückblick')).toHaveLength(2);
    expect(filtere(e, '  ')).toHaveLength(3);
  });

  it('ein neues Spiel hat ein leeres Archiv', () => {
    expect(archivEintraege(s0, (id) => id)).toEqual([]);
  });
});
