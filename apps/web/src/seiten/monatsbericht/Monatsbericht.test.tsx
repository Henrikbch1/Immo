// @vitest-environment jsdom
import { monatsSchluessel, plusMonate, type Spielstand, weiter } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { mitAntworten, WELT } from '../finanzierung/testHilfe.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, ziel: [] as unknown[] }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => (x: unknown) => {
    holder.ziel.push(x);
    return Promise.resolve();
  },
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    spielStore: { weiter: () => null },
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});

const { Monatsbericht } = await import('./Monatsbericht.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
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

const nachMonat = (): Spielstand => weiter(mitAntworten(), { typ: 'MONAT' }, WELT).stand;

describe('Monatsbericht (S-07)', () => {
  it('zeigt Kopfsatz, setzt den Fokus auf die Überschrift und sagt den Kopfsatz einmal an (AK-S07-5)', async () => {
    holder.store = await storeMit(nachMonat());
    render(<Monatsbericht suche={{}} />);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toMatch(/^Monatsbericht [A-ZÄÖÜ]/);
    expect(document.activeElement).toBe(h1);
    const live = screen.getAllByRole('status');
    expect(live).toHaveLength(1);
    expect(live[0]?.textContent).toMatch(/Deine Liquidität ist /);
  });

  it('Umschalter Diagramm und Tabelle: Tabelle zeigt alle sechs Posten (AK-S07-1)', async () => {
    holder.store = await storeMit(nachMonat());
    render(<Monatsbericht suche={{}} />);
    const diagramm = screen.getByRole('button', { name: 'Diagramm' });
    expect(diagramm.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Tabelle' }));
    const tabelle = screen.getByRole('table', { name: /Kontobewegung/ });
    const zeilen = within(tabelle).getAllByRole('row');
    expect(zeilen).toHaveLength(1 + 8);
    expect(screen.getByRole('button', { name: 'Tabelle' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('Archiv: Auswahl eines Monats navigiert mit dem Monat in der URL (AK-S07-4)', async () => {
    const s = nachMonat();
    holder.store = await storeMit(s);
    holder.ziel = [];
    render(<Monatsbericht suche={{ monat: monatsSchluessel(plusMonate(s.uhr.monat, -1)) }} />);
    const auswahl = screen.getByRole('combobox', { name: /Archiv/ });
    const optionen = within(auswahl).getAllByRole('option');
    expect(optionen.length).toBeGreaterThanOrEqual(2);
    fireEvent.change(auswahl, { target: { value: optionen[optionen.length - 1]?.getAttribute('value') } });
    expect(holder.ziel).toHaveLength(1);
  });

  it('Monat ohne Bericht: Leerzustand statt leerer Seite', async () => {
    holder.store = await storeMit(nachMonat());
    render(<Monatsbericht suche={{ monat: '2000-01' }} />);
    expect(screen.getByText('Für diesen Monat gibt es keinen Bericht')).toBeTruthy();
  });
});
