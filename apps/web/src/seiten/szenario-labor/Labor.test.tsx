// @vitest-environment jsdom

import { neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { spielstandHash } from '../../../../../packages/sim-core/src/speichern/spielstand.ts';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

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
vi.mock('../../spiel/welt.ts', async () => {
  const { MPB_GILT: m, weltMit: w } = await import(
    '../../../../../packages/sim-core/src/testhelfer/bestand.ts'
  );
  return { weltDerApp: () => w(m), waehleWelt: () => {} };
});

const { Labor } = await import('./Labor.tsx');
afterEach(cleanup);

async function store(stand: Spielstand = standMitDarlehen(weltMit(MPB_GILT), 24)): Promise<SpielStore> {
  const s = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await s.initialisiere();
  return s;
}

describe('Szenario-Labor (S-32)', () => {
  it('zeigt den Hinweis, dass der Spielstand unberührt bleibt, und die Annahmen', async () => {
    holder.store = await store();
    render(<Labor />);
    expect(screen.getByText(/Simulation außerhalb deines Spielstands/)).toBeTruthy();
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThanOrEqual(5);
    expect((screen.getByRole('checkbox', { name: /Zins plus/ }) as HTMLInputElement).checked).toBe(true);
  });

  it('Simulation liefert Ergebnis mit Text und Tabelle und verändert den Spielstand nicht (AK-S32-1)', async () => {
    holder.store = await store();
    const vorher = spielstandHash(holder.store.get().stand as never);
    render(<Labor />);
    fireEvent.click(screen.getByRole('button', { name: 'Simulation starten' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Ergebnis' })).toBeTruthy(), {
      timeout: 20_000,
    });
    expect(screen.getByText(/Im ungünstigen Fall/, { selector: 'li' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Konto als Tabelle zeigen' }));
    expect(screen.getByRole('table')).toBeTruthy();
    expect(spielstandHash(holder.store.get().stand as never)).toBe(vorher);
  }, 30_000);

  it('rechnet auch mit Selbständigkeit (S4, schwankendes Netto) bis zum Ergebnis', async () => {
    holder.store = await store(neuesSpiel({ profilId: 'S4', seed: '00112233445566778899aabbccddeeff' }));
    render(<Labor />);
    fireEvent.click(screen.getByRole('button', { name: 'Simulation starten' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Ergebnis' })).toBeTruthy(), {
      timeout: 20_000,
    });
  }, 30_000);

  it('ein Rechenfehler endet mit einer Meldung statt in endlosem Rechnen', async () => {
    const s4 = neuesSpiel({ profilId: 'S4', seed: '00112233445566778899aabbccddeeff' });
    holder.store = await store({ ...s4, meta: { ...s4.meta, seed: 'kaputt' } });
    const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Labor />);
    fireEvent.click(screen.getByRole('button', { name: 'Simulation starten' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/ließ sich .* nicht rechnen/);
    expect(screen.queryByText(/^Rechne /)).toBeNull();
    konsole.mockRestore();
  });
});
