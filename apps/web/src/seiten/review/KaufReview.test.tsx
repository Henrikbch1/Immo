// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { mitBestandsmieter, TEST_WELT } from '../vermietung/testHilfe.ts';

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
  useParams: () => ({ objektId: 'O1' }),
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
const { KaufReview } = await import('./KaufReview.tsx');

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

describe('Kauf-Review (S-42)', () => {
  it('zeigt Erwartet gegen Tatsächlich als Tabelle mit Ursache und Lernfrage', async () => {
    const s0 = mitBestandsmieter();
    const faellig = s0.review.O1?.faellig ?? s0.uhr.monat;
    holder.store = await storeMit(monate(s0, TEST_WELT, faellig - s0.uhr.monat + 1));
    render(<KaufReview />);
    expect(screen.getByRole('heading', { level: 1, name: /Rückblick auf deinen Kauf/ })).toBeTruthy();
    const tabelle = screen.getByRole('table', { name: /Erwartet gegen tatsächlich/ });
    expect(tabelle.textContent).toMatch(/Kaltmiete im Monat/);
    expect(tabelle.textContent).toMatch(/Leerstand in Monaten/);
    expect(screen.getByRole('heading', { level: 2, name: /Notiz ins Tagebuch/ })).toBeTruthy();
  });

  it('Wert antippen öffnet die Erklär-Karte', async () => {
    holder.store = await storeMit(monate(mitBestandsmieter(), TEST_WELT, 3));
    render(<KaufReview />);
    const knoepfe = screen.getAllByRole('button', { name: /€/ });
    fireEvent.click(knoepfe[0] as HTMLElement);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('Notiz abschließen setzt den Review auf gesehen und zeigt die Notiz', async () => {
    holder.store = await storeMit(monate(mitBestandsmieter(), TEST_WELT, 3));
    render(<KaufReview />);
    fireEvent.change(screen.getByRole('textbox', { name: /nächsten Kauf/ }), {
      target: { value: 'Puffer einplanen' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Rückblick abschließen/ }));
    expect(screen.getByRole('status').textContent).toMatch(/Puffer einplanen/);
    expect(holder.store.get().stand?.review.O1?.gesehen).toBe(true);
    expect(holder.store.get().stand?.review.O1?.notiz).toBe('Puffer einplanen');
  });
});
