// @vitest-environment jsdom
import { K2_SEED, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { k2Start } from './k2Start.ts';

const zustand = vi.hoisted(() => ({ stand: null as Spielstand | null, pfad: '/spiel/aktuell/cockpit' }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => unknown }) =>
    select({ location: { pathname: zustand.pfad } }),
}));
vi.mock('../spiel/app.ts', () => ({ useSpiel: () => ({ stand: zustand.stand }) }));

const { Coachmark } = await import('./Coachmark.tsx');

beforeEach(() => {
  localStorage.clear();
  zustand.stand = k2Start();
  zustand.pfad = '/spiel/aktuell/cockpit';
});
afterEach(cleanup);

describe('Coachmark (AK-K2-1)', () => {
  it('zeigt im K2-Spiel einen Hinweis zum Bildschirm, mit Überspringen', () => {
    render(<Coachmark />);
    expect(screen.getByRole('complementary', { name: 'Hinweis zum Einstieg' }).textContent).toMatch(
      /Posteingang/,
    );
    expect(screen.getByRole('button', { name: 'Hinweise überspringen' })).toBeTruthy();
  });

  it('kein Hinweis in einem normalen Spiel', () => {
    zustand.stand = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });
    render(<Coachmark />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('kein Hinweis auf einem anderen Bildschirm', () => {
    zustand.pfad = '/spiel/aktuell/bestand';
    render(<Coachmark />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('„Verstanden“ blendet den Hinweis für diesen Bildschirm dauerhaft aus', () => {
    const { unmount } = render(<Coachmark />);
    fireEvent.click(screen.getByRole('button', { name: 'Verstanden' }));
    expect(screen.queryByRole('complementary')).toBeNull();
    unmount();
    render(<Coachmark />);
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(JSON.parse(localStorage.getItem(`immo.k2.${K2_SEED}`) as string).gesehen).toEqual(['cockpit']);
  });

  it('„Hinweise überspringen“ schaltet alle ab', () => {
    render(<Coachmark />);
    fireEvent.click(screen.getByRole('button', { name: 'Hinweise überspringen' }));
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(JSON.parse(localStorage.getItem(`immo.k2.${K2_SEED}`) as string).aus).toBe(true);
  });
});
