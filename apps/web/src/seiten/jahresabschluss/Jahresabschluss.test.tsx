// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar, TEST_WELT } from '../abrechnung/testHilfe.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('../../spiel/welt.ts', () => ({
  weltDerApp: () => TEST_WELT_REF.welt,
  weltFuerNeuesSpiel: () => TEST_WELT_REF.welt,
  waehleWelt: () => {},
}));
const TEST_WELT_REF = vi.hoisted(() => ({ welt: null as unknown }));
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
  const { useCallback } = await import('react');
  return {
    useBefehl: () =>
      useCallback((daten: Parameters<SpielStore['fuehreAus']>[0]) => {
        const fehler = (holder.store as SpielStore).fuehreAus(daten);
        return fehler ? { ok: false as const, fehler } : { ok: true as const };
      }, []),
  };
});

TEST_WELT_REF.welt = TEST_WELT;
const { Jahresabschluss } = await import('./Jahresabschluss.tsx');

afterEach(cleanup);

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Jahresabschluss-Seite', () => {
  it('zeigt Vermögen, Pflichten mit Fristen und die Steuererklärung', async () => {
    holder.store = await storeMit(imJanuar());
    const { container } = render(<Jahresabschluss suche={{}} />);
    expect(screen.getByRole('heading', { level: 1, name: /^Jahresabschluss 20\d\d$/ })).toBeTruthy();
    expect(screen.getByText(/Dein Vermögen lag am Jahresende bei/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /^Pflichten 20/ })).toBeTruthy();
    expect(screen.getAllByText(/^Nebenkostenabrechnung 20/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Steuererklärung 20/).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('die Steuererklärung abgeben setzt die Pflicht auf erledigt', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Jahresabschluss suche={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Steuererklärung abgeben' }));
    expect(await screen.findByText(/Steuererklärung 20\d\d abgegeben\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Steuererklärung abgeben' })).toBeNull();
    expect(screen.getByText('Erledigt')).toBeTruthy();
  });

  it('ohne Abschluss steht ein Leerzustand mit Weg zurück', async () => {
    const s = imJanuar();
    holder.store = await storeMit({ ...s, jahresabschluss: {} });
    render(<Jahresabschluss suche={{}} />);
    expect(screen.getByText('Noch kein Jahr abgeschlossen')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zum Cockpit' })).toBeTruthy();
  });
});
