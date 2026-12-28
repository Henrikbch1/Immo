// @vitest-environment jsdom
import type { Spielstand, Welt } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { vermieteteWohnung, WELT_BREMEN, WELT_OHNE_REGEL } from './testHilfe.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  welt: null as Welt | null,
  navigate: vi.fn(),
}));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ einheitId: 'E1', objektId: 'O1' }),
  useNavigate: () => holder.navigate,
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

const { Einheit } = await import('./Einheit.tsx');

afterEach(() => {
  cleanup();
  holder.navigate.mockClear();
});

async function start(welt: Welt): Promise<void> {
  const s = vermieteteWohnung(welt);
  holder.welt = welt;
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand: s }), speichern: async () => {}, loeschen: async () => {} },
    () => s.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
}
const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

describe('Einheit und Mieterhöhungs-Assistent (S-22)', () => {
  it('ohne Schritt: Vertragsdaten und Einstieg in den Assistenten', async () => {
    await start(WELT_BREMEN);
    render(<Einheit schritt={undefined} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Mieter und Miete' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Zahlungseingang' })).toBeTruthy();
    expect(screen.getByRole('img', { name: /voll bezahlt/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Miethistorie' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mieterhöhung prüfen' }));
    expect(holder.navigate).toHaveBeenCalledWith(expect.objectContaining({ search: { schritt: 1 } }));
  });

  it('Schritt 1: alle Wege sichtbar, unzulässige mit Grund', async () => {
    await start(WELT_BREMEN);
    render(<Einheit schritt={1} />);
    expect(screen.getByText(/Anpassung an die ortsübliche Vergleichsmiete/)).toBeTruthy();
    expect(screen.getByText(/Indexanpassung/)).toBeTruthy();
    expect(screen.getByText('Der Vertrag ist kein Indexmietvertrag.')).toBeTruthy();
  });

  it('Deep-Link auf Schritt 2 in Bremen zeigt Kappung 15 % mit Quelle, ohne Regel 20 %', async () => {
    await start(WELT_BREMEN);
    const { unmount } = render(<Einheit schritt={2} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Schritt 2 von 4');
    expect(screen.getAllByText(/Kappungsgrenze von 15/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Testquelle § 558/)).toBeTruthy();
    unmount();
    await start(WELT_OHNE_REGEL);
    render(<Einheit schritt={2} />);
    expect(screen.getAllByText(/Kappungsgrenze von 20/).length).toBeGreaterThan(0);
  });

  it('Schritt 4: vormerken legt die Erhöhung im Spielstand an', async () => {
    await start(WELT_BREMEN);
    render(<Einheit schritt={4} />);
    fireEvent.click(screen.getByRole('button', { name: /^Mieterhöhung auf .* vormerken/ }));
    expect(aktuell().mietvertraege.MV1?.vormerkung?.stand).toBe('VORGEMERKT');
    expect(screen.getByRole('status').textContent).toContain('Vorgemerkt');
  });

  it('Disclaimer steht in jedem Schritt', async () => {
    await start(WELT_BREMEN);
    render(<Einheit schritt={3} />);
    expect(screen.getByText('Vereinfachte Spielregel, keine Rechtsberatung.')).toBeTruthy();
  });
});
