import type { Buchung, Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import {
  MPB_GILT,
  monate,
  startMitObjekt,
  weltMit,
} from '../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { portfolioFixture } from '../../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { objektNameMitStand } from '../spiel/namen.ts';
import { gruppiereAuszug, saldoNach } from './auszug.ts';

const WELT = weltMit(MPB_GILT);
const s: Spielstand = monate(startMitObjekt(WELT), WELT, 5);
const optionen = (x: Spielstand, jeObjekt: boolean, maxPosten = 10_000) => ({
  maxPosten,
  jeObjekt,
  objektVon: (b: Buchung) => b.objektId ?? (b.darlehenId ? x.darlehen[b.darlehenId]?.objektId : null) ?? null,
  name: (id: string) => objektNameMitStand(x, id),
});
const summe = (x: readonly { betragCent: number }[]) => x.reduce((a, b) => a + b.betragCent, 0);

describe('gruppiereAuszug (U-05)', () => {
  it('ein Hausgeld ist ein Posten mit allen Kostenarten als Einzelheiten', () => {
    const { monate: m } = gruppiereAuszug(s.journal, optionen(s, true));
    const hausgeld = m[0]?.posten.filter((p) => p.titel === 'Hausgeld') ?? [];
    expect(hausgeld).toHaveLength(1);
    expect(hausgeld[0]?.objektId).toBe('O1');
    expect(hausgeld[0]?.anzahl).toBeGreaterThan(5);
    expect(hausgeld[0]?.details.some((d) => /Wasserversorgung/.test(d.text))).toBe(true);
    expect(summe(hausgeld[0]?.details ?? [])).toBe(hausgeld[0]?.betragCent);
  });

  it('nichts geht verloren: Summen und Anzahl je Monat gleich dem Journal, neueste Monate zuerst', () => {
    const p = portfolioFixture(4);
    const x = monate(p.s, p.welt, 4);
    for (const jeObjekt of [true, false]) {
      const g = gruppiereAuszug(x.journal, optionen(x, jeObjekt));
      expect(g.weitere).toBe(false);
      expect(g.monate.map((m) => m.monat)).toEqual(
        [...new Set(x.journal.map((b) => b.monat))].sort((a, b) => b - a),
      );
      for (const m of g.monate) {
        const buchungen = x.journal.filter((b) => b.monat === m.monat);
        expect(summe(m.posten)).toBe(summe(buchungen));
        expect(m.posten.reduce((a, q) => a + q.anzahl, 0)).toBe(buchungen.length);
        expect(new Set(m.posten.map((q) => q.schluessel)).size).toBe(m.posten.length);
        for (const q of m.posten) if (q.details.length > 0) expect(summe(q.details)).toBe(q.betragCent);
      }
    }
  });

  it('ohne Trennung nach Objekt nennt der Posten die Summe je Objekt', () => {
    const p = portfolioFixture(11);
    const x = monate(p.s, p.welt, 2);
    const miete = gruppiereAuszug(x.journal, optionen(x, false)).monate[0]?.posten.find((q) =>
      q.titel.startsWith('Miete'),
    );
    expect(miete?.objektId).toBeNull();
    expect(objektNameMitStand(x, 'O11')).toMatch(/^Haus Bremen, \d+ Einheiten, Nr\. 11$/);
    expect(miete?.details.map((d) => d.text)).toEqual(
      Array.from({ length: 11 }, (_, i) => objektNameMitStand(x, `O${i + 1}`)),
    );
  });

  it('hält ganze Monate zusammen und meldet, ob es ältere gibt', () => {
    const g = gruppiereAuszug(s.journal, optionen(s, true, 6));
    expect(g.weitere).toBe(true);
    expect(g.monate.reduce((a, m) => a + m.posten.length, 0)).toBeLessThanOrEqual(6);
    expect(g.monate).not.toHaveLength(0);
    expect(gruppiereAuszug([], optionen(s, true))).toEqual({ monate: [], weitere: false });
  });

  it('der Kontostand am Monatsende stimmt mit dem Monatsabschluss überein', () => {
    for (const h of s.historie) expect(saldoNach(s.journal, h.monat)).toBe(h.kontostandCent);
  });
});
