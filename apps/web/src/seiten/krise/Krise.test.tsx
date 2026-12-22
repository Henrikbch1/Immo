// @vitest-environment jsdom
import { neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bucheSofort } from '../../../../../packages/sim-core/src/buch/konto.ts';
import { MPB_GILT, monate, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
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

const { Krise } = await import('./Krise.tsx');
afterEach(cleanup);

const WELT = weltMit(MPB_GILT);
const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

function knapp(): Spielstand {
  const stand = standMitDarlehen(WELT, 24);
  return monate(
    bucheSofort(stand, { art: 'KORREKTUR', betragCent: -50_000_000 - stand.konten.giroCent }),
    WELT,
    3,
  );
}

async function store(stand: Spielstand = knapp()): Promise<SpielStore> {
  const s = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await s.initialisiere();
  return s;
}

describe('Krisen-Flow (O-08)', () => {
  it('Stufe 0 ist ruhig: keine Notwege, kein roter Bankschritt, keine Mahnung in Aussicht (U-07)', async () => {
    holder.store = await store(neuesSpiel({ profilId: 'S1', seed: '0'.repeat(32), welt: WELT }));
    render(<Krise />);
    expect(screen.getByRole('heading', { name: /Stufe 0 von 4/ })).toBeTruthy();
    expect(screen.getByText(/Du hast kein laufendes Darlehen/)).toBeTruthy();
    expect(screen.queryByText('Darlehen wird bedient')).toBeNull();
    expect(screen.queryByText(/mahnt die Bank die offene Zahlung/)).toBeNull();
    expect(screen.queryByRole('button', { name: /prüfen und wählen|Ablehnen/ })).toBeNull();
    expect(screen.queryByRole('img', { name: /Rahmen zu/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Darlehen hoch' })).toBeTruthy();
  });

  it('zeigt Stufe, Bankschritte, Optionskarten und die Zahlungsreihenfolge', async () => {
    holder.store = await store();
    render(<Krise />);
    expect(screen.getByRole('heading', { name: 'Krise' })).toBeTruthy();
    expect(screen.getByText(/Stufe \d von 4/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Was die Bank tut' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Das prüfen und wählen/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Darlehen hoch' })).toBeTruthy();
  });

  it('Option ablehnen schreibt die Entscheidung in den Spielstand', async () => {
    holder.store = await store();
    render(<Krise />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Ablehnen' })[0] as HTMLElement);
    const k = aktuell().krise;
    expect(Object.values(k?.optionen ?? {})).toContain('ABGELEHNT');
  });

  it('Zahlungsreihenfolge lässt sich ändern', async () => {
    holder.store = await store();
    render(<Krise />);
    fireEvent.click(screen.getByRole('button', { name: 'Darlehen hoch' }));
    expect(aktuell().krise?.prioritaet[0]).not.toBe(undefined);
  });
});
