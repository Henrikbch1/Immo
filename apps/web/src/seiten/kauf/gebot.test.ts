import type { AngebotsWissen, Spielstand } from '@immo/sim-core';
import { cents } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { mitAntworten, WELT } from '../finanzierung/testHilfe.ts';
import { gebotAnsicht } from './gebot.ts';

const t = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

function mitWissen(aendere: (w: AngebotsWissen) => AngebotsWissen): Spielstand {
  const s = mitAntworten();
  const id = s.deals.D1?.angebotId as string;
  const w = s.wissen[id] as AngebotsWissen;
  return { ...s, wissen: { ...s.wissen, [id]: aendere(w) } };
}

describe('gebotAnsicht: belegte Mängel (ZF)', () => {
  it('ohne Beleg kein Abzug und kein Satz über Mängel', () => {
    const a = gebotAnsicht(
      mitWissen((w) => ({ ...w, befunde: {} })),
      'D1',
      WELT,
    );
    expect(a?.maengelCent).toBe(0);
    expect(a?.hebel.join(' ')).not.toContain('belegt');
  });

  it('belegte Mängel: Summe steht als Argument da, ohne den Anteil des Verkäufers zu verraten', () => {
    const a = gebotAnsicht(
      mitWissen((w) => ({ ...w, befunde: { GEWERK: cents(900_000), FEUCHTE: cents(300_000) } })),
      'D1',
      WELT,
    );
    expect(a?.maengelCent).toBe(1_200_000);
    expect(t(a?.hebel[0] ?? '')).toContain('12.000 €');
    expect(a?.hebel.join(' ')).not.toMatch(/80|%/);
  });

  it('ein Verdacht auf Feuchte ist kein Argument', () => {
    const a = gebotAnsicht(
      mitWissen((w) => ({
        ...w,
        befunde: {},
        merkmale: {
          ...w.merkmale,
          FEUCHTE: { stufe: 'SCHAETZUNG', spanne: [200_000, 900_000], basis: 'BESICHTIGUNG' },
        },
      })),
      'D1',
      WELT,
    );
    expect(a?.hebel.join(' ')).toContain('zählt nicht als Argument');
  });
});
