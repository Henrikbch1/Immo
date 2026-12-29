// @vitest-environment jsdom
import type { Welt } from '@immo/sim-core';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { vermieteteWohnung, WELT_BREMEN } from '../einheit/testHilfe.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, welt: null as Welt | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, search }: { children: ReactNode; to: string; search?: { filter?: string } }) => (
    <a href={`${to}${search?.filter ? `?filter=${search.filter}` : ''}`}>{children}</a>
  ),
}));
vi.mock('../../komponenten/ObjektLink.tsx', () => ({
  ObjektLink: ({ children }: { children: ReactNode }) => <a href="#objekt">{children}</a>,
}));
vi.mock('../../spiel/welt.ts', () => ({
  weltDerApp: () => holder.welt,
  weltFuerNeuesSpiel: () => holder.welt,
  waehleWelt: () => {},
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    spielStore: {},
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});

const { Einheiten } = await import('./Einheiten.tsx');

afterEach(cleanup);

async function start(): Promise<void> {
  const s = vermieteteWohnung(WELT_BREMEN);
  holder.welt = WELT_BREMEN;
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand: s }), speichern: async () => {}, loeschen: async () => {} },
    () => s.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
}

describe('Einheiten und Mieter (S-39)', () => {
  it('Tabelle mit Zeilen- und Spaltenköpfen, Schnellfilter mit Anzahl', async () => {
    await start();
    render(<Einheiten />);
    expect(screen.getByRole('heading', { level: 1, name: 'Einheiten und Mieter' })).toBeTruthy();
    const filter = screen.getByRole('navigation', { name: 'Schnellfilter' });
    expect(within(filter).getByText('Erhöhung jetzt möglich (1)')).toBeTruthy();
    const tabelle = screen.getByRole('table');
    expect(within(tabelle).getByRole('columnheader', { name: 'Objekt' })).toBeTruthy();
    expect(within(tabelle).getByRole('rowheader', { name: /^Wohnung/ })).toBeTruthy();
    expect(within(tabelle).getByText('jetzt möglich')).toBeTruthy();
  });

  it('Filter ohne Treffer zeigt einen Leerzustand statt einer leeren Tabelle', async () => {
    await start();
    render(<Einheiten filter="leer" />);
    expect(screen.getByText('Keine Einheit passt zu diesem Filter.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
