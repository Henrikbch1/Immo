// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Welche Stelle beim Rendern wirft: die Seite oder der Rahmen (B-03). */
const wurf = vi.hoisted(() => ({ wo: 'seite' as 'seite' | 'rahmen' }));

vi.mock('./seiten/Start.tsx', () => ({
  Start: () => {
    if (wurf.wo === 'seite') throw new RangeError('Kein ganzzahliger Centbetrag: 1e+21');
    return <h1>Start</h1>;
  },
}));
vi.mock('./shell/PwaHinweis.tsx', () => ({ PwaHinweis: () => null }));
// Immer im Rahmen, auch ohne Spiel (kommt mit `SpielTeile` nach, P-03).
vi.mock('./komponenten/KrisenBanner.tsx', () => ({
  KrisenBanner: () => {
    if (wurf.wo === 'rahmen') throw new Error('Rahmen kaputt');
    return null;
  },
}));

const { router } = await import('./router.tsx');

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Fehlerseite im Router (B-03)', () => {
  it('Fehler in einer Seite: Hinweis auf Deutsch, Navigation bleibt, Wege zurück', async () => {
    wurf.wo = 'seite';
    render(<RouterProvider router={router} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Diese Seite lässt sich nicht anzeigen' }),
    ).toBeTruthy();
    expect(screen.getAllByRole('navigation', { name: 'Hauptnavigation' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zu den Spielständen' }).getAttribute('href')).toMatch(
      /#\/spielstaende$/,
    );
    expect(screen.getByText(/Kein ganzzahliger Centbetrag/)).toBeTruthy();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
  });

  it('Fehler im Rahmen selbst: Fehlerseite ohne Rahmen, der Stand lässt sich trotzdem sichern', async () => {
    wurf.wo = 'rahmen';
    render(<RouterProvider router={router} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Immo lässt sich gerade nicht anzeigen' }),
    ).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).toBeNull();
    const sichern = screen.getByRole('button', { name: 'Spielstand als Datei sichern' });
    fireEvent.click(sichern);
    expect(await screen.findByText('Es läuft kein Spiel, das du sichern könntest.')).toBeTruthy();
  });
});
