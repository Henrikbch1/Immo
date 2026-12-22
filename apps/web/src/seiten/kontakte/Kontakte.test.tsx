// @vitest-environment jsdom
import { neuesSpiel } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { weltDerApp } from '../../spiel/welt.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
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
vi.mock('../../spiel/hooks.ts', () => ({
  useBefehl: () => (daten: Parameters<SpielStore['fuehreAus']>[0]) => {
    const fehler = (holder.store as SpielStore).fuehreAus(daten);
    return fehler ? { ok: false as const, fehler } : { ok: true as const };
  },
}));

const { Kontakte } = await import('./Kontakte.tsx');
afterEach(cleanup);

async function store(): Promise<SpielStore> {
  const stand = neuesSpiel({
    profilId: 'S1',
    seed: '00112233445566778899aabbccddeeff',
    welt: weltDerApp(),
  });
  const s = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await s.initialisiere();
  return s;
}

describe('Kontakte', () => {
  it('Leerzustand, Kennenlernen verschiebt den Kontakt ins Adressbuch, der Fokus geht mit', async () => {
    holder.store = await store();
    render(<Kontakte />);
    expect(screen.getByText('Noch steht hier niemand')).toBeTruthy();
    const [knopf] = screen.getAllByRole('button', { name: /^Kennenlernen für 60/ });
    fireEvent.click(knopf as HTMLElement);
    expect(screen.queryByText('Noch steht hier niemand')).toBeNull();
    const buch = screen.getByRole('heading', { name: 'Dein Adressbuch' }).closest('section') as HTMLElement;
    const name = within(buch).getByRole('heading', { level: 3 });
    expect(document.activeElement).toBe(name);
    expect(screen.getByRole('status').textContent).toContain('kennengelernt');
    expect(screen.getByText(/noch 10 freie Aktionspunkte/)).toBeTruthy();
    const treffen = within(buch).getByRole('button', { name: /^Treffen für 60/ });
    expect(treffen.getAttribute('aria-disabled')).toBe('true');
    const vorher = holder.store.get().stand;
    fireEvent.click(treffen);
    expect(holder.store.get().stand).toBe(vorher);
  });

  it('eine andere Region zeigt andere Makler und Handwerker, die Banken bleiben', async () => {
    holder.store = await store();
    render(<Kontakte />);
    const namen = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.dataset.kontakt);
    expect(namen()).toContain('MAKLER-R01');
    fireEvent.change(screen.getByLabelText('Region für Makler und Handwerker'), { target: { value: 'R03' } });
    expect(namen()).toEqual([
      'MAKLER-R03',
      'HANDWERKER-R03',
      'BANKBERATER-B1',
      'BANKBERATER-B2',
      'BANKBERATER-B3',
    ]);
  });
});
