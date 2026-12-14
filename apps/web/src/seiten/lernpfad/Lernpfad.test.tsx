// @vitest-environment jsdom
import { KAPITEL, kapitelSpiel, spieleMusterloesung } from '@immo/content';
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { vergesseLernpfad } from '../../lernpfad/fortschritt.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { weltDerApp } from '../../spiel/welt.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, navigiert: [] as unknown[] }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => (
    <a
      href={
        params ? to.replace('$kapitel', params.kapitel ?? '').replace('$spielId', params.spielId ?? '') : to
      }
    >
      {children}
    </a>
  ),
  useNavigate: () => (a: unknown) => {
    holder.navigiert.push(a);
    return Promise.resolve();
  },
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

const { Lernpfad } = await import('./Lernpfad.tsx');
const { KapitelStart } = await import('./KapitelStart.tsx');
const { KapitelEnde } = await import('./KapitelEnde.tsx');
const { Musterloesung } = await import('../musterloesung/Musterloesung.tsx');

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
beforeEach(() => {
  vergesseLernpfad();
  holder.navigiert.length = 0;
});
afterEach(cleanup);

async function storeMit(stand: Spielstand | null): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    {
      laden: async () => (stand ? { ok: true, stand } : { ok: false, grund: 'leer' }),
      speichern: async () => {},
      loeschen: async () => {},
    } as never,
    () => '00112233445566778899aabbccddeeff',
  );
  await store.initialisiere();
  holder.store = store;
  return store;
}
const kapitel = (id: string) => {
  const k = KAPITEL.find((x) => x.id === id);
  if (!k) throw new Error(id);
  return k;
};

describe('Lernpfad S-33', () => {
  it('listet K1 bis K9, geplante Kapitel als Leerzustand mit Sprint-Hinweis', async () => {
    await storeMit(null);
    render(<Lernpfad />);
    expect(screen.getByRole('heading', { level: 1, name: 'Lernpfad' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Kapitel' }).children).toHaveLength(9);
    expect(screen.getAllByText('Geplant')).toHaveLength(4);
    expect(screen.getAllByText(/Dieses Kapitel kommt in einem späteren Sprint/)).toHaveLength(4);
    expect(screen.getByRole('list', { name: 'Historische Szenarien' }).children).toHaveLength(2);
    expect(screen.getByText('Bankfähig werden')).toBeTruthy();
    expect(screen.getAllByText('Empfohlen nach der Voraussetzung').length).toBeGreaterThan(0);
  });
});

describe('Kapitel-Start', () => {
  it('nennt Lernziele und Dauer und startet ein Spiel mit dem Szenario', async () => {
    const store = await storeMit(null);
    render(<KapitelStart kapitelId="K1" />);
    expect(screen.getByText('Das lernst du')).toBeTruthy();
    expect(screen.getByText('Haushaltsplan verstehen')).toBeTruthy();
    expect(screen.getByText(/Dauer: 20 bis 30 Minuten/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kapitel beginnen' }));
    expect(store.get().stand?.meta.szenario?.id).toBe(kapitel('K1').szenario);
    expect(holder.navigiert).toHaveLength(1);
  });

  it('fragt vor dem Ersetzen eines laufenden Spiels', async () => {
    const welt = weltDerApp();
    const k2 = kapitel('K2');
    await storeMit(kapitelSpiel(k2, welt, '0'.repeat(32)));
    render(<KapitelStart kapitelId="K1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Kapitel beginnen' }));
    expect(screen.getByRole('alert').textContent).toContain('wird durch das Kapitel ersetzt');
    expect(holder.navigiert).toHaveLength(0);
  });

  it('nennt für ein geplantes Kapitel den Sprint', async () => {
    await storeMit(null);
    render(<KapitelStart kapitelId="K6" />);
    expect(screen.getByText(/Dieses Kapitel kommt in einem späteren Sprint/)).toBeTruthy();
  });

  it('gesperrtes Kapitel: Hinweis auf die Voraussetzung, Start bleibt möglich', async () => {
    await storeMit(null);
    render(<KapitelStart kapitelId="K2" />);
    expect(screen.getByText(/baut auf K1 auf/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kapitel beginnen' })).toBeTruthy();
  });
});

describe('Kapitel-Ende', () => {
  it('zeigt erreichte Lernziele mit Begründung nach der Musterlösung', async () => {
    const welt = weltDerApp();
    const k1 = kapitel('K1');
    const lauf = spieleMusterloesung(kapitelSpiel(k1, welt, '0'.repeat(32)), welt, k1);
    await storeMit(lauf.stand);
    render(<KapitelEnde kapitelId="K1" />);
    expect(screen.getByText('2 von 2 Lernzielen erreicht.', { exact: false })).toBeTruthy();
    expect(screen.getByText(/Haushaltsplan verstehen: erreicht/)).toBeTruthy();
    expect(screen.getByText(/Lebenshaltung von/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Wiederholen' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Musterlösung ansehen' })).toBeTruthy();
  });

  it('nicht erreichte Ziele werden ehrlich benannt, ohne Wertung der Person', async () => {
    const k1 = kapitel('K1');
    await storeMit(kapitelSpiel(k1, weltDerApp(), '0'.repeat(32)));
    render(<KapitelEnde kapitelId="K1" />);
    expect(screen.getByText('0 von 2 Lernzielen erreicht.', { exact: false })).toBeTruthy();
    expect(screen.getAllByText(/noch nicht erreicht/).length).toBeGreaterThan(0);
    expect(screen.getByText(/kein Scheitern/)).toBeTruthy();
  });

  it('ohne Lauf dieses Kapitels: Leerzustand', async () => {
    await storeMit(null);
    render(<KapitelEnde kapitelId="K3" />);
    expect(screen.getByText('Kein Lauf dieses Kapitels aktiv')).toBeTruthy();
  });
});

describe('Musterlösung', () => {
  it('zeigt Schritte mit den Zahlen aus dem Kern und öffnet die Erklär-Karte', async () => {
    await storeMit(null);
    render(<Musterloesung kapitelId="K1" />);
    expect(screen.getByText(/unter diesen Annahmen/)).toBeTruthy();
    const schritte = screen.getByRole('list', { name: 'Schritte' });
    expect(schritte.children.length).toBe(kapitel('K1').musterloesung.schritte.length);
    const knopf = screen.getAllByRole('button', { name: /Wie wurde das berechnet/ })[0];
    if (!knopf) throw new Error('keine Zahl');
    fireEvent.click(knopf);
    expect(screen.getByRole('dialog', { hidden: true }).hasAttribute('open')).toBe(true);
  });
});
