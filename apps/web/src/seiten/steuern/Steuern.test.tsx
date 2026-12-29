// @vitest-environment jsdom
import { monthIndex, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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
const { Steuern } = await import('./Steuern.tsx');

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
afterEach(cleanup);

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Steuern-Seite', () => {
  it('zeigt Anlage V mit Summenzeile, Brücke, Fristen und Fußzeile (AK-S30-1)', async () => {
    holder.store = await storeMit(imJanuar());
    const { container } = render(<Steuern suche={{ jahr: 2027 }} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Steuern 2027' })).toBeTruthy();
    const t = screen.getByRole('table', { name: /Einnahmen, Werbungskosten und Abschreibung/ });
    expect(within(t).getByRole('columnheader', { name: 'Posten' })).toBeTruthy();
    expect(within(t).getAllByRole('rowheader').length).toBeGreaterThan(3);
    expect(t.querySelector('tfoot')).toBeTruthy();
    expect(screen.getByRole('table', { name: /Vom steuerlichen Ergebnis zum Cashflow/ })).toBeTruthy();
    expect(screen.getByText(/Prozent der Grenze verbraucht\./)).toBeTruthy();
    expect(screen.getByText(/keine Steuerberatung\./)).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('AK-S30-2: die AfA öffnet die Erklär-Karte mit Satz und Monaten', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Steuern suche={{ jahr: 2027 }} />);
    const t = screen.getByRole('table', { name: /Einnahmen, Werbungskosten/ });
    const knopf = within(t)
      .getAllByRole('button', { name: /Wie wurde das berechnet\? Abschreibung/ })
      .at(0);
    fireEvent.click(knopf as HTMLElement);
    const karte = screen.getByRole('dialog', { name: 'Abschreibung (AfA) im Jahr' });
    fireEvent.click(within(karte).getByRole('button', { name: /AfA nach Monaten im Besitz/ }));
    const tiefer = screen.getByRole('dialog', { name: 'AfA nach Monaten im Besitz' });
    expect(within(tiefer).getByRole('button', { name: /AfA für die Monate im Besitz/ })).toBeTruthy();
  });

  it('die Kaufpreisaufteilung lässt sich festlegen und ist danach nicht mehr geschätzt', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Steuern suche={{ jahr: 2027 }} />);
    expect(screen.getAllByText(/Gebäudeanteil geschätzt/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(/Bodenanteil, Wohnung \S+, Bremen/), { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aufteilung festlegen' }));
    expect(await screen.findByText(/Aufteilung für „Wohnung \S+, Bremen.*“ festgelegt\./)).toBeTruthy();
    const stand = holder.store.get().stand as Spielstand;
    expect(Object.values(stand.steuer.objekte)[0]?.bodenanteilBp).toBe(2_500);
  });

  it('ohne Objekt ein Leerzustand, der erklärt, was hier erscheint', async () => {
    const s = imJanuar();
    holder.store = await storeMit({
      ...s,
      objekte: {},
      steuer: { objekte: {}, jahre: {}, bescheide: {} },
      uhr: { ...s.uhr, monat: monthIndex(2026, 11) },
    });
    render(<Steuern suche={{}} />);
    expect(screen.getByText('Noch keine Steuern aus Vermietung')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zum Markt' })).toBeTruthy();
  });
});
