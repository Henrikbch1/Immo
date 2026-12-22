import { describe, expect, it } from 'vitest';
import type { Buchung } from '../speichern/spielstand.ts';
import { weltMit } from '../testhelfer/bestand.ts';
import { portfolioFixture } from '../testhelfer/portfolio.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { buchungenImMonat, buchungenVonBis, journalIndexAb } from './journal.ts';

const b = (monat: number): Buchung => ({ monat, art: 'GEHALT', betragCent: 1, saldoNachCent: 0 }) as Buchung;

describe('Journalfenster', () => {
  const j = [b(3), b(3), b(4), b(6), b(6), b(6)];

  it('findet die Grenzen auch bei Lücken, vor dem Anfang und hinter dem Ende', () => {
    expect([2, 3, 4, 5, 6, 7].map((m) => journalIndexAb(j, m))).toEqual([0, 0, 2, 3, 3, 6]);
    expect(journalIndexAb([], 5)).toBe(0);
    expect(buchungenVonBis(j, 4, 6)).toHaveLength(4);
    expect(buchungenImMonat(j, 5)).toEqual([]);
  });

  it('liefert auf einem echten Bestand dasselbe wie ein Filter über das ganze Journal', () => {
    const welt = weltMit();
    let s = portfolioFixture(3).s;
    for (let i = 0; i < 6; i++) s = monatsSchritt(s, welt);
    const start = s.uhr.monat;
    for (let m = start - 12; m <= start + 1; m++)
      expect(buchungenImMonat(s.journal, m)).toEqual(s.journal.filter((x) => x.monat === m));
    expect(pruefeInvarianten(s)).toEqual([]);
  });
});
