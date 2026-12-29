// @vitest-environment jsdom
import { exposeRunde } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { weltFuerNeuesSpiel } from '../../spiel/welt.ts';
import { exposeUebung } from '../../uebung/fortschritt.ts';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));
const SEED = '00112233445566778899aabbccddeeff';
vi.mock('../../spiel/store.ts', () => ({ neuerSeed: () => SEED }));
const { ExposeUebung, verdecktText } = await import('./ExposeUebung.tsx');

const WELT = weltFuerNeuesSpiel();
const runde = exposeRunde(SEED, WELT);
beforeEach(() => localStorage.clear());
afterEach(cleanup);

const klick = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('Zehn Exposés (Z26 T4)', () => {
  it('jede Runde: zehn Wohnungen einer Stadt, drei bis sechs lohnen sich, keine liegt knapp an der Grenze', () => {
    const staedte = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const r = exposeRunde(i.toString(16).padStart(2, '0').repeat(16), WELT);
      staedte.add(r.region.id);
      expect(new Set(r.blaetter.map((b) => b.angebot.id)).size).toBe(10);
      expect(r.blaetter.every((b) => b.angebot.regionId === r.region.id)).toBe(true);
      const gut = r.blaetter.filter((b) => b.lohnt).length;
      expect(gut).toBeGreaterThanOrEqual(3);
      expect(gut).toBeLessThanOrEqual(6);
      for (const b of r.blaetter) {
        expect(b.lohnt).toBe(b.angebot.preisCent <= r.grenze * b.angebot.expose.istMieteCent);
        expect(Math.abs(b.monatsmieten / r.grenze - 1)).toBeGreaterThanOrEqual(0.04);
      }
    }
    expect(staedte.size).toBeGreaterThan(10);
  });

  it('alles richtig: Auflösung nennt es, die Grenze trennt die Tabelle, der Fortschritt zählt zehn', () => {
    render(<ExposeUebung />);
    for (const b of runde.blaetter) klick(b.lohnt ? 'Ansehen' : 'Weglegen');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Alle zehn richtig einsortiert');
    const zeilen = within(screen.getByRole('table')).getAllByRole('row');
    const gut = runde.blaetter.filter((b) => b.lohnt).length;
    expect(zeilen[gut + 1]?.textContent).toContain(`Grenze: ${runde.grenze}`);
    expect(zeilen).toHaveLength(12);
    expect(exposeUebung.speicher.lese().letzte).toEqual(Array(10).fill(true));
    expect(screen.getByText(verdecktText(runde))).toBeTruthy();
  });

  it('zurücknehmen geht vor der Auflösung, gezählt wird erst am Ende', () => {
    render(<ExposeUebung />);
    klick('Ansehen');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Exposé 2 von 10');
    klick('Letzte Entscheidung zurücknehmen');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Exposé 1 von 10');
    expect(exposeUebung.speicher.lese().letzte).toEqual([]);
    for (const b of runde.blaetter) klick(b.lohnt ? 'Weglegen' : 'Ansehen');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('0 von 10 richtig einsortiert');
    klick('Neue Runde');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Exposé 1 von 10');
  });
});
