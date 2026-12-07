// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar } from '../abrechnung/testHilfe.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, navigiert: [] as unknown[] }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => (o: unknown) => {
    holder.navigiert.push(o);
  },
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

const { Kalender } = await import('./Kalender.tsx');

afterEach(() => {
  cleanup();
  holder.navigiert = [];
});

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Kalender (S-40)', () => {
  it('Liste nach Monaten mit Frist, Zugehörigkeit und Link zum Vorgang', async () => {
    holder.store = await storeMit(imJanuar());
    const { container } = render(<Kalender suche={{}} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Demnächst' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(2);
    expect(screen.getByText(/Abrechnung 2027 muss beim Mieter sein/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zur Abrechnung' })).toBeTruthy();
    expect(screen.getByText('Eigentümerversammlung')).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('Filter schreibt Art und Objekt in die URL', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Kalender suche={{}} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Art' }), { target: { value: 'WEG' } });
    expect(holder.navigiert.at(-1)).toMatchObject({ search: { art: 'WEG' } });
  });

  it('gefilterte Liste zeigt nur die gewählte Art und die Anzahl', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Kalender suche={{ art: 'WEG' }} />);
    expect(screen.queryByText(/Abrechnung 2027 muss beim Mieter sein/)).toBeNull();
    expect(screen.getByText('Eigentümerversammlung')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/Eintr/);
    const filter = screen.getByRole('form', { name: 'Filter für den Kalender' });
    expect(within(filter).getByRole('combobox', { name: 'Art' })).toBeTruthy();
  });

  it('Leerzustand erklärt, wann Einträge erscheinen', async () => {
    const s = imJanuar();
    holder.store = await storeMit({
      ...s,
      mietvertraege: {},
      abrechnungen: {},
      weg: {},
      darlehen: {},
      steuer: { objekte: {}, jahre: {}, bescheide: {} },
    });
    render(<Kalender suche={{}} />);
    expect(screen.getByText('Noch keine Fristen')).toBeTruthy();
  });
});
