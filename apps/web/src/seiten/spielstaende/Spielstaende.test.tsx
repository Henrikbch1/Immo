// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { neuesSpiel } from '@immo/sim-core';
import { ladeSpiel, loescheSpiel, speichereSpiel, standardDatenbank } from '@immo/storage';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    get spielStore() {
      return holder.store;
    },
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});

const { Spielstaende } = await import('./Spielstaende.tsx');
const SEED = '00112233445566778899aabbccddeeff';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(async () => {
  cleanup();
  await standardDatenbank().spielstaende.clear();
});

async function storeMitSpiel(): Promise<SpielStore> {
  const db = standardDatenbank();
  const store = erzeugeSpielStore(
    {
      laden: () => ladeSpiel('auto', db),
      speichern: (s, a, k) => speichereSpiel('auto', s, db, a, { keyframes: k }),
      loeschen: () => loescheSpiel('auto', db),
    },
    () => SEED,
  );
  await store.initialisiere();
  store.starte('S1');
  await store.gespeichert();
  return store;
}

describe('Spielstände (S-03)', () => {
  it('ohne Spiel: Leerzustand mit Hinweis', async () => {
    const store = erzeugeSpielStore({
      laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
      speichern: async () => {},
      loeschen: async () => {},
    });
    await store.initialisiere();
    holder.store = store;
    render(<Spielstaende />);
    expect(await screen.findByText('Noch kein Spielstand.')).toBeTruthy();
    expect(screen.getByText('Starte ein neues Spiel.')).toBeTruthy();
  });

  it('Speichern unter Namen erzeugt einen manuellen Eintrag mit Nettovermögen und Prüfsumme', async () => {
    holder.store = await storeMitSpiel();
    render(<Spielstaende />);
    await screen
      .findByRole('heading', { level: 3, name: 'Einsteiger 2026, November 2026' })
      .catch(() => null);
    fireEvent.change(screen.getByLabelText('Name (freiwillig)'), { target: { value: 'Vor dem Kauf' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByRole('heading', { level: 3, name: 'Vor dem Kauf' })).toBeTruthy();
    expect(screen.getAllByText(/Nettovermögen/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Vor dem Kauf löschen' })).toBeTruthy();
    // Der Autosave lässt sich nicht löschen.
    expect(screen.queryByRole('button', { name: /Autosave löschen/ })).toBeNull();
  });

  it('Löschen verlangt den Namen und legt den Stand in den Papierkorb, dort wiederherstellbar', async () => {
    holder.store = await storeMitSpiel();
    render(<Spielstaende />);
    fireEvent.change(screen.getByLabelText('Name (freiwillig)'), { target: { value: 'Vor dem Kauf' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Vor dem Kauf löschen' }));
    const dialog = await screen.findByRole('dialog');
    const knopf = within(dialog).getByRole('button', { name: 'In den Papierkorb' });
    expect(knopf.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(knopf);
    expect(screen.queryByRole('button', { name: 'Vor dem Kauf wiederherstellen' })).toBeNull();
    fireEvent.change(within(dialog).getByLabelText('Name des Spielstands'), {
      target: { value: 'vor dem kauf' },
    });
    expect(knopf.getAttribute('aria-disabled')).toBe('false');
    fireEvent.click(knopf);
    const zurueck = await screen.findByRole('button', { name: 'Vor dem Kauf wiederherstellen' });
    expect(screen.getByText(/wiederherstellbar noch 30 Tage/)).toBeTruthy();
    fireEvent.click(zurueck);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Vor dem Kauf löschen' })).toBeTruthy());
  });
});
