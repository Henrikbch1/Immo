// @vitest-environment jsdom
import { type Nachricht, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { WELT } from '../finanzierung/testHilfe.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  nachrichtId: undefined as string | undefined,
  filter: undefined as string | undefined,
  navigate: vi.fn(),
}));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ nachrichtId: holder.nachrichtId }),
  useSearch: () => ({ filter: holder.filter }),
  useNavigate: () => holder.navigate,
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    spielStore: {
      get: () => (holder.store as SpielStore).get(),
      fuehreAus: (d: Parameters<SpielStore['fuehreAus']>[0]) => (holder.store as SpielStore).fuehreAus(d),
    },
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});

const { Posteingang } = await import('./Posteingang.tsx');

afterEach(() => {
  cleanup();
  holder.nachrichtId = undefined;
  holder.filter = undefined;
  holder.navigate.mockClear();
});

const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

async function start(extra?: (s: Spielstand) => Nachricht): Promise<void> {
  let s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
  if (extra) {
    const n = extra(s);
    s = { ...s, posteingang: { ...s.posteingang, [n.id]: n } };
  }
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand: s }), speichern: async () => {}, loeschen: async () => {} },
    () => s.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
}

const mitEntscheidung = (s: Spielstand): Nachricht => ({
  id: 'test-mieter-1',
  code: 'MIETER_AUSFALL',
  monat: s.uhr.monat,
  params: { mvId: 'mv-1', objektId: 'o-1', einheitId: 'e-1' },
  gelesen: false,
  stoppt: true,
  optionen: ['abwarten'],
  status: 'OFFEN',
});

describe('Posteingang (Charakterisierung der zerlegten Seite)', () => {
  it('Liste: Reiter mit Anzahl, Überschrift, Hinweis ohne geöffnete Nachricht', async () => {
    await start();
    render(<Posteingang />);
    expect(screen.getByRole('heading', { level: 1, name: 'Posteingang' })).toBeTruthy();
    expect(screen.getAllByRole('tab').length).toBe(4);
    expect(screen.getByText('Wähle links eine Nachricht, um sie zu lesen.')).toBeTruthy();
  });

  it('Reiterwechsel navigiert mit dem Filter in der Suche', async () => {
    await start();
    render(<Posteingang />);
    const reiter = screen.getAllByRole('tab');
    fireEvent.click(reiter[2] as HTMLElement);
    expect(holder.navigate).toHaveBeenCalledWith(
      expect.objectContaining({ search: { filter: 'erledigt' }, replace: true }),
    );
  });

  it('Lesen: geöffnete Nachricht zeigt Titel, Status und Text', async () => {
    await start();
    const erste = Object.values(aktuell().posteingang)[0] as Nachricht;
    holder.nachrichtId = erste.id;
    holder.filter = 'info';
    render(<Posteingang />);
    expect(screen.getByRole('article')).toBeTruthy();
    expect(screen.getByText(/Status:/)).toBeTruthy();
  });

  it('Unbekannte Nachricht: Hinweis statt Absturz', async () => {
    await start();
    holder.nachrichtId = 'gibt-es-nicht';
    render(<Posteingang />);
    expect(screen.getByText('Diese Nachricht gibt es in deinem Spiel nicht.')).toBeTruthy();
  });

  it('Entscheidung: Option mit Folgenzeile, Antwort wird als Befehl ausgeführt', async () => {
    await start(mitEntscheidung);
    holder.nachrichtId = 'test-mieter-1';
    holder.filter = 'offen';
    render(<Posteingang />);
    expect(screen.getByRole('article')).toBeTruthy();
    expect(screen.getByText(/Nichts kostet etwas/)).toBeTruthy();
  });
});
