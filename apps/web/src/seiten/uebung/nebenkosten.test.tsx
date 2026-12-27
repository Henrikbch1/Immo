// @vitest-environment jsdom
import { BETRKV_KATALOG, type MonthIndex } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nkErgebnis, nkFall } from './nebenkostenFall.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', () => ({ useSpiel: () => ({ stand: null }) }));
vi.mock('../../spiel/store.ts', () => ({ neuerSeed: () => 'test' }));

const { NebenkostenUebung } = await import('./NebenkostenUebung.tsx');
const { briefAusEingabe } = await import('./NebenkostenRechner.tsx');
const { nebenkostenUebung } = await import('../../uebung/fortschritt.ts');

const heute = 322 as MonthIndex;
afterEach(cleanup);

describe('Fall der Nebenkostenübung', () => {
  it('rechnet das letzte volle Jahr ab und sortiert wie der Katalog des § 2 BetrKV', () => {
    let nachzahlung = 0;
    for (let r = 1; r <= 60; r++) {
      const f = nkFall('x', r, heute);
      const e = nkErgebnis(f);
      expect(f.jahr).toBe(2025);
      for (const z of f.zeilen) expect(z.ergebnis.umlagefaehig).toBe(BETRKV_KATALOG[z.art].umlagefaehig);
      expect(f.zeilen.filter((z) => !z.ergebnis.umlagefaehig)).toHaveLength(4);
      expect(new Set(f.zeilen.map((z) => z.art)).size).toBe(f.zeilen.length);
      expect(e.kostenCent).toBe(
        e.umlageCent + f.grundsteuerCent + f.heizung.gesamtCent - f.heizung.vermieterCent,
      );
      expect(e.saldoCent).not.toBe(0);
      if (e.saldoCent > 0) nachzahlung++;
    }
    expect(nachzahlung).toBeGreaterThan(10);
    expect(nachzahlung).toBeLessThan(50);
    expect(nkFall('x', 1, 323 as MonthIndex).jahr).toBe(2025);
    expect(nkFall('x', 1, 324 as MonthIndex).jahr).toBe(2026);
  });
});

describe('Übung Nebenkosten abrechnen', () => {
  it('führt mit richtigen Antworten zum Schreiben mit demselben Saldo und zählt als richtig', () => {
    nebenkostenUebung.speicher.vergiss();
    const f = nkFall('test', 1, heute);
    const e = nkErgebnis(f);
    render(<NebenkostenUebung />);
    const weiter = (n = 'Weiter') => fireEvent.click(screen.getByRole('button', { name: n }));
    const haken = screen.getAllByRole('checkbox');
    f.zeilen.forEach((z, i) => {
      if (z.ergebnis.umlagefaehig) fireEvent.click(haken[i] as HTMLElement);
    });
    weiter('Auswahl prüfen');
    expect(screen.getByText(/Alle Positionen sind richtig sortiert/)).toBeTruthy();
    weiter();
    const anteil = f.zeilen.find((z) => z.ergebnis.umlagefaehig)?.anteilCent ?? 0;
    for (const cent of [anteil, e.heizungMieterCent, Math.abs(e.saldoCent)]) {
      fireEvent.change(screen.getByLabelText('Dein Ergebnis'), {
        target: { value: formatZahl(cent / 100, 2) },
      });
      weiter('Ergebnis prüfen');
      expect(screen.getByText('Richtig.')).toBeTruthy();
      weiter();
    }
    fireEvent.click(screen.getByRole('radio', { name: '31. Dezember 2026' }));
    weiter('Antwort prüfen');
    weiter('Abrechnung ansehen');
    expect(screen.getByText(/5 von 5 Schritten/)).toBeTruthy();
    expect(
      screen.getByRole('rowheader', { name: e.saldoCent > 0 ? 'Nachzahlung' : 'Guthaben' }),
    ).toBeTruthy();
    expect(nebenkostenUebung.speicher.lese().letzte).toEqual([true]);
  });
});

describe('Rechner mit eigenen Zahlen', () => {
  const basis = { jahr: '2025', wohnung: '60', haus: '600', monate: '12', voraus: '100' };
  it('verteilt nach Fläche, zieht CO₂-Anteil und Vorauszahlungen ab', () => {
    const b = briefAusEingabe({ ...basis, WASSER: '3.000', grundsteuer: '240', heizung: '800', co2: '40' });
    // 300 + 240 + 760 − 1.200 = 100 €
    expect(b?.kostenCent).toBe(130_000);
    expect((b?.kostenCent ?? 0) - (b?.vorausCent ?? 0)).toBe(10_000);
  });
  it('rechnet bei einem halben Mietjahr nur die Mietmonate', () => {
    const b = briefAusEingabe({ ...basis, monate: '6', WASSER: '3.000', grundsteuer: '240' });
    expect(b?.zeilen.map((z) => z.anteilCent)).toEqual([15_000, 12_000]);
    expect(b?.vorausCent).toBe(60_000);
  });
  it('gibt ohne sinnvolle Flächen kein Schreiben aus', () => {
    expect(briefAusEingabe({ ...basis, haus: '40' })).toBeNull();
    expect(briefAusEingabe({ ...basis, jahr: '' })).toBeNull();
  });
});
