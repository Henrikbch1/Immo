// @vitest-environment jsdom
import type { Spielstand, Welt } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { portfolioFixture } from '../../../../../packages/sim-core/src/testhelfer/portfolio.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, welt: null as Welt | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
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
vi.mock('../../spiel/hooks.ts', () => ({ useBefehl: () => () => ({ ok: true }) }));

const { Portfolio } = await import('./Portfolio.tsx');

// jsdom hat kein Layout: Der Bildlauf-Container bekommt eine feste Größe, damit der Virtualisierer Zeilen rechnet.
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 640 });
Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 1000 });

afterEach(cleanup);

async function start(n: number): Promise<Spielstand> {
  const { s, welt } = portfolioFixture(n);
  holder.welt = welt;
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand: s }), speichern: async () => {}, loeschen: async () => {} },
    () => s.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
  return s;
}

describe('Portfolio-Übersicht (S-20)', () => {
  it('200 Objekte: Summenleiste, nur ein Ausschnitt der Zeilen im DOM (AK-S20-1)', async () => {
    await start(200);
    const t0 = Date.now();
    render(<Portfolio onSuche={() => {}} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Portfolio' })).toBeTruthy();
    expect(screen.getByText(/200 Objekte mit/)).toBeTruthy();
    const tabelle = screen.getByRole('table');
    const zeilen = within(tabelle).getAllByRole('row');
    expect(zeilen.length).toBeGreaterThan(5);
    expect(zeilen.length).toBeLessThan(60);
    expect(Date.now() - t0).toBeLessThan(5_000);
  }, 30_000);

  it('jede Linse zeigt Bewertung mit Icon und Text, nie nur Farbe (AK-S20-3)', async () => {
    await start(3);
    render(<Portfolio suche={{ linse: 'FINANZIERUNG' }} onSuche={() => {}} />);
    const tabelle = screen.getByRole('table');
    expect(within(tabelle).getByRole('columnheader', { name: 'Bewertung: Finanzierung' })).toBeTruthy();
    expect(within(tabelle).getAllByText(/in Ordnung|Achtung|kritisch/).length).toBeGreaterThanOrEqual(3);
    expect(tabelle.querySelectorAll('svg[aria-hidden="true"]').length).toBeGreaterThanOrEqual(3);
  });

  it('Linse wechseln ruft onSuche; Auswahl zeigt die Massenaktionsleiste mit Anzahl', async () => {
    await start(3);
    const geaendert: unknown[] = [];
    render(<Portfolio onSuche={(x) => geaendert.push(x)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Wert' }));
    expect(geaendert).toEqual([{ linse: 'WERT' }]);
    expect(screen.queryByRole('toolbar')).toBeNull();
    fireEvent.click(screen.getAllByLabelText(/^(Haus|Wohnung) .+, Bremen.* auswählen$/)[0] as HTMLElement);
    fireEvent.click(screen.getAllByLabelText(/^(Haus|Wohnung) .+, Bremen.* auswählen$/)[1] as HTMLElement);
    const leiste = screen.getByRole('toolbar', { name: 'Massenaktionen' });
    expect(within(leiste).getByText('2 Objekte ausgewählt')).toBeTruthy();
    fireEvent.click(within(leiste).getByRole('button', { name: 'Verwaltung beauftragen' }));
    expect(screen.getByText(/wechseln zur Hausverwaltung|haben diese Verwaltung schon/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Stresstest im Szenario-Labor/ })).toBeTruthy();
  });

  it('ein Objekt ohne Darlehen: kein „in Ordnung“ für Streuung und Bank (B-05)', async () => {
    const s = await start(1);
    const store = erzeugeSpielStore(
      {
        laden: async () => ({ ok: true, stand: { ...s, darlehen: {} } }),
        speichern: async () => {},
        loeschen: async () => {},
      },
      () => s.meta.seed,
    );
    await store.initialisiere();
    holder.store = store;
    render(<Portfolio suche={{ linse: 'RISIKO' }} onSuche={() => {}} />);
    const klumpen = screen.getByRole('region', { name: 'Klumpen im Bestand' });
    expect(within(klumpen).getByText('Du hast erst ein Objekt, noch keine Streuung.')).toBeTruthy();
    expect(within(klumpen).getAllByText('Keine Schulden')).toHaveLength(2);
    expect(within(klumpen).queryByText('in Ordnung')).toBeNull();
  });

  it('leerer Bestand: Leerzustand mit Weg zum Markt', async () => {
    const s = await start(1);
    const leer = { ...s, objekte: {} } as Spielstand;
    const store = erzeugeSpielStore(
      { laden: async () => ({ ok: true, stand: leer }), speichern: async () => {}, loeschen: async () => {} },
      () => s.meta.seed,
    );
    await store.initialisiere();
    holder.store = store;
    render(<Portfolio onSuche={() => {}} />);
    expect(screen.getByText('Noch kein Objekt')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zum Markt' })).toBeTruthy();
  });
});
