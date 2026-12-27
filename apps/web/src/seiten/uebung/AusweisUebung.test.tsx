// @vitest-environment jsdom
import type { MonthIndex } from '@immo/sim-core';
import { AUSWEIS_BEFUNDE, ausweisAufgabe } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', () => ({ useSpiel: () => ({ stand: null }) }));
vi.mock('../../spiel/store.ts', () => ({ neuerSeed: () => 'test' }));

const { AusweisUebung, erklaerungAusweis } = await import('./AusweisUebung.tsx');
const { ausweisUebung } = await import('../../uebung/fortschritt.ts');
const { pflichtangaben } = await import('../../komponenten/energie/texte.ts');

const heute = 322 as MonthIndex;
afterEach(cleanup);

describe('Übung Energieausweis prüfen', () => {
  it('fragt, löst mit Erklärung auf, zählt und legt einen neuen Ausweis vor', () => {
    ausweisUebung.speicher.vergiss();
    render(<AusweisUebung />);
    const a = ausweisAufgabe('test', 1, heute);
    const wahl = screen.getAllByRole('radio');
    expect(wahl).toHaveLength(4);
    fireEvent.click(wahl[AUSWEIS_BEFUNDE.indexOf(a.richtig)] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Antwort prüfen' }));
    expect(screen.getByText('Richtig.')).toBeTruthy();
    expect(ausweisUebung.speicher.lese().letzte).toEqual([true]);
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Ausweis' }));
    expect(document.activeElement?.textContent).toMatch(/^Ausweis 2/);
  });

  it('erklärt jeden Fehler ohne Gedankenstrich', () => {
    for (let r = 1; r < 40; r++) expect(erklaerungAusweis(ausweisAufgabe('x', r, heute))).not.toMatch(/[–—]/);
  });
});

describe('Pflichtangaben im Inserat', () => {
  it('nennen das Ausstellungsdatum erst ab 2027', () => {
    const { ausweis } = ausweisAufgabe('x', 1, heute);
    expect(pflichtangaben(ausweis, 323 as MonthIndex)).not.toContain('ausgestellt');
    expect(pflichtangaben(ausweis, 324 as MonthIndex)).toContain('ausgestellt im');
  });
});
