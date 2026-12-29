import { schnittMieteBp, schnittNachfrageBp } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { schnittMiete, schnittWirkung } from './schnitt.ts';

const glatt = (s: string | null) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ');

describe('Grundriss in Worten', () => {
  it('Richtung und Größe stimmen mit dem Kern überein, nahe am Durchschnitt steht keine Zahl', () => {
    for (let p = 0; p <= 100; p++) {
      const bp = schnittNachfrageBp(p);
      const t = glatt(schnittWirkung(p));
      if (Math.abs(bp) < 100) expect(t, String(p)).toContain('etwa so viele');
      else
        expect(t, String(p)).toContain(
          `rund ${Math.round(Math.abs(bp) / 100)} % ${bp > 0 ? 'mehr' : 'weniger'} Bewerber`,
        );
      const m = schnittMiete(p);
      if (Math.abs(schnittMieteBp(p)) < 100) expect(m).toBeNull();
      else expect(glatt(m)).toContain(schnittMieteBp(p) > 0 ? 'mehr Miete' : 'niedriger');
    }
  });
});
