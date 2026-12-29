// @vitest-environment jsdom
import { szenarioPerId } from '@immo/data';
import { monatsSchritt, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { historischesSpiel } from '../../spiel/marktreihen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  navigiert: [] as unknown[],
  ohneReihen: false,
}));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useRouterState: () => '/spiel/aktuell/cockpit',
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
vi.mock('../../spiel/maschine.ts', () => ({
  seedFuerNeuesSpiel: () => '00112233445566778899aabbccddeeff',
}));
// Datenpaket ohne Reihen: dieselbe Welt, nur ohne `marktreihen` (Leerzustand, Z19 T9).
vi.mock('../../spiel/welt.ts', async (orig) => {
  const echt = await orig<typeof import('../../spiel/welt.ts')>();
  const welt = (w: ReturnType<typeof echt.weltDerApp>) => {
    if (!holder.ohneReihen) return w;
    const { marktreihen: _, ...ohne } = w;
    return ohne;
  };
  return {
    ...echt,
    weltDerApp: () => welt(echt.weltDerApp()),
    weltFuerNeuesSpiel: () => welt(echt.weltFuerNeuesSpiel()),
  };
});

const { Szenarien } = await import('./Szenarien.tsx');
const { SzenarioStart } = await import('./SzenarioStart.tsx');
const { SzenarioEnde } = await import('./SzenarioEnde.tsx');
const { weltDerApp } = await import('../../spiel/welt.ts');
const { KapitelBanner } = await import('../../komponenten/KapitelBanner.tsx');

beforeEach(() => {
  holder.navigiert.length = 0;
  holder.ohneReihen = false;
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

describe('Historische Szenarien (Z19)', () => {
  it('Liste: H2 und H4 startbereit mit Datenstand', async () => {
    await storeMit(null);
    render(<Szenarien />);
    const liste = screen.getByRole('list', { name: 'Historische Szenarien' });
    expect(liste.children).toHaveLength(2);
    expect(screen.getAllByText('Startbereit')).toHaveLength(2);
  });

  it('Start: H4 beginnt mit den Reihen und navigiert ins Cockpit', async () => {
    const store = await storeMit(null);
    render(<SzenarioStart szenarioId="h4-zinswende" />);
    expect(screen.getByText('Das lernst du')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Szenario beginnen' }));
    expect(store.get().stand?.meta.szenario?.id).toBe('h4-zinswende');
    expect(store.get().stand?.meta.szenario?.replayBis).toBeDefined();
    expect(holder.navigiert).toHaveLength(1);
  });

  it('ohne Reihen im Datenpaket: Leerzustand mit Grund und Lücken, kein Start', async () => {
    holder.ohneReihen = true;
    await storeMit(null);
    render(<Szenarien />);
    expect(screen.getAllByText('Noch nicht spielbar')).toHaveLength(2);
    cleanup();
    render(<SzenarioStart szenarioId="h2-niedrigzins" />);
    expect(screen.getByRole('heading', { name: 'Es fehlen Marktdaten für den Zeitraum.' })).toBeTruthy();
    expect(screen.getByText(/Bauzins \(Zinsbindung über 10 Jahre\): keine Reihe im Datenpaket/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Szenario beginnen' })).toBeNull();
  });

  it('Ende: während des Spiels nur der bisherige Verlauf, mit Tabelle; ohne Lehren', async () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    let s = historischesSpiel(sz, weltDerApp(), '00112233445566778899aabbccddeeff');
    for (let i = 0; i < 3; i++) s = monatsSchritt(s, weltDerApp());
    await storeMit(s);
    render(<SzenarioEnde szenarioId="h4-zinswende" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bisheriger Verlauf' })).toBeTruthy();
    expect(screen.queryByText('Was dieser Zeitraum zeigt')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Als Tabelle zeigen' }));
    expect(screen.getByRole('table').querySelectorAll('tbody tr').length).toBe(2);
  });

  it('Ende erreicht: Auswertung mit Lernzielen und Lehren, Verlauf vollständig', async () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    const s = historischesSpiel(sz, weltDerApp(), '00112233445566778899aabbccddeeff');
    const ende = s.meta.szenario?.endeMonat;
    if (ende === undefined) throw new Error('H4 ohne Ende');
    await storeMit({ ...s, uhr: { ...s.uhr, monat: ende } });
    render(<SzenarioEnde szenarioId="h4-zinswende" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Auswertung' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Deine Lernziele' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Die Rate entscheidet über den Preis' })).toBeTruthy();
    expect(screen.getByText('Zins lange festschreiben: nicht erreicht')).toBeTruthy();
  });

  it('Banner: am Ende des Zeitraums führt es zur Auswertung, vorher nicht', async () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    const s = historischesSpiel(sz, weltDerApp(), '00112233445566778899aabbccddeeff');
    await storeMit(s);
    render(<KapitelBanner />);
    expect(screen.queryByText(/im letzten Monat des Zeitraums/)).toBeNull();
    cleanup();
    const ende = s.meta.szenario?.endeMonat;
    if (ende === undefined) throw new Error('H4 ohne Ende');
    await storeMit({ ...s, uhr: { ...s.uhr, monat: ende } });
    render(<KapitelBanner />);
    expect(
      screen.getByText('Zinswende 2021 bis 2025: Du bist im letzten Monat des Zeitraums angekommen.'),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zur Auswertung' }).getAttribute('href')).toBe(
      '/szenarien/$id/ende',
    );
  });
});
