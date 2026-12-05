// @vitest-environment jsdom
import { aktiveAngebotIds, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { WELT } from '../finanzierung/testHilfe.ts';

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
vi.mock('../../spiel/hooks.ts', async () => {
  const { useCallback, useSyncExternalStore } = await import('react');
  return {
    useBefehl: () =>
      useCallback((daten: Parameters<SpielStore['fuehreAus']>[0]) => {
        const fehler = (holder.store as SpielStore).fuehreAus(daten);
        return fehler ? { ok: false as const, fehler } : { ok: true as const };
      }, []),
    useSpielAuswahl: (sel: (z: ReturnType<SpielStore['get']>) => unknown) => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(
        s.subscribe,
        () => sel(s.get()),
        () => sel(s.get()),
      );
    },
  };
});

const { Merkliste } = await import('./Merkliste.tsx');
const { MerkStern } = await import('../../komponenten/MerkStern.tsx');

afterEach(cleanup);

const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

async function start(): Promise<{ id: string }> {
  const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand: s }), speichern: async () => {}, loeschen: async () => {} },
    () => s.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
  const region = Object.keys(s.regionen)[0] as string;
  return { id: aktiveAngebotIds(s, region)[0] as string };
}

describe('Merkliste (S-16)', () => {
  it('Leerzustand mit dem Satz aus der Spezifikation', async () => {
    await start();
    render(<Merkliste />);
    expect(screen.getByText('Merke Angebote mit dem Stern, um sie hier zu sammeln.')).toBeTruthy();
  });

  it('Stern ist ein Umschaltknopf mit gleichbleibendem Namen und aria-pressed; Klick merkt und entmerkt', async () => {
    const { id } = await start();
    render(<MerkStern angebotId={id} titel="Wohnung A" />);
    const schalter = screen.getByRole('button', { name: 'Merken: Wohnung A' });
    expect(schalter.getAttribute('aria-pressed')).toBe('false');
    expect(schalter.textContent).toContain('Merken');
    fireEvent.click(schalter);
    expect(aktuell().merkliste[id]).toBeDefined();
    expect(screen.getByRole('button', { name: /^Merken: / }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /^Merken: / }));
    expect(aktuell().merkliste[id]).toBeUndefined();
  });

  it('Notiz speichern und Entfernen', async () => {
    const { id } = await start();
    (holder.store as SpielStore).fuehreAus({ typ: 'merken', angebotId: id });
    render(<Merkliste />);
    fireEvent.change(screen.getByRole('textbox', { name: /^Notiz/ }), { target: { value: 'Balkon prüfen' } });
    fireEvent.click(screen.getByRole('button', { name: /^Notiz speichern/ }));
    expect(aktuell().merkliste[id]?.notiz).toBe('Balkon prüfen');
    expect(screen.getByText('Notiz gespeichert.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Entfernen/ }));
    expect(aktuell().merkliste[id]).toBeUndefined();
  });
});
