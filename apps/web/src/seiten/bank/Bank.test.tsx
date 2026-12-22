// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../komponenten/ObjektLink.tsx', () => ({
  ObjektLink: ({ children }: { children: ReactNode }) => <span>{children}</span>,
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

const { Bank } = await import('./Bank.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);

async function storeMitDarlehen(): Promise<SpielStore> {
  const stand = standMitDarlehen(weltMit(MPB_GILT), 24);
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Bank (S-29)', () => {
  it('Rahmen je Bank mit „Rahmen frei“, Beleihung, Checkliste und Bankberater statt Leerzustand', async () => {
    holder.store = await storeMitDarlehen();
    render(<Bank />);
    expect(screen.getAllByText('Rahmen frei', { selector: 'dt' }).length).toBe(3);
    expect(screen.getByRole('heading', { name: 'Beleihung je Objekt' })).toBeTruthy();
    const portfolio = screen
      .getByRole('heading', { name: 'Portfoliobetrachtung' })
      .closest('section') as HTMLElement;
    expect(within(portfolio).getAllByRole('listitem')).toHaveLength(4);
    expect(within(portfolio).getAllByText(/erfüllt/).length).toBe(4);
    const berater = screen
      .getByRole('heading', { name: 'Deine Bankberater' })
      .closest('section') as HTMLElement;
    expect(within(berater).getAllByRole('listitem')).toHaveLength(3);
    expect(within(berater).getAllByText('Noch nicht getroffen')).toHaveLength(3);
    expect(within(berater).getByRole('link', { name: 'Kontakte treffen' })).toBeTruthy();
    expect(berater.textContent).toContain('keinen Einfluss');
    expect(screen.queryByText(/Phase P7|Noch nicht freigeschaltet/)).toBeNull();
  });

  it('jede Zahl der Haushaltsrechnung öffnet die Erklär-Karte', async () => {
    holder.store = await storeMitDarlehen();
    render(<Bank />);
    const knopf = screen.getByRole('button', { name: /^Überschuss: .*Wie wurde das berechnet\?/ });
    fireEvent.click(knopf);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('keine Gedankenstriche und keine Mittelpunkte', async () => {
    holder.store = await storeMitDarlehen();
    const { container } = render(<Bank />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });
});
