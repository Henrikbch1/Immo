// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { mitLeererEinheit, TEST_WELT } from './testHilfe.ts';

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
  useParams: () => ({ einheitId: 'E1', objektId: 'O1' }),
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
    useVorschau: (daten: Parameters<SpielStore['vorschau']>[0] | null) =>
      daten ? (holder.store as SpielStore).vorschau(daten) : null,
  };
});

TEST_WELT_REF.welt = TEST_WELT;
const { Vermietung } = await import('./Vermietung.tsx');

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

describe('Vermietung (S-23)', () => {
  it('leere Einheit: Mietpreisbremse mit Grenze und Stand, Preisstufen als Tabelle', async () => {
    holder.store = await storeMit(mitLeererEinheit());
    render(<Vermietung />);
    expect(screen.getByRole('heading', { level: 1, name: /^Wohnung mit .* vermieten$/ })).toBeTruthy();
    expect(screen.getByText(/gilt die Mietpreisbremse \(Stand Dezember 2026\)/)).toBeTruthy();
    const tabelle = screen.getByRole('table', { name: /Erwartete Bewerber/ });
    expect(within(tabelle).getAllByRole('row')).toHaveLength(4);
  });

  it('AK-S23-1: Miete über der Grenze ist nicht abschließbar und wird begründet', async () => {
    holder.store = await storeMit(mitLeererEinheit());
    render(<Vermietung />);
    fireEvent.change(screen.getByRole('textbox', { name: /Kaltmiete/ }), { target: { value: '9999' } });
    expect(screen.getByRole('alert').textContent).toMatch(/über der Mietpreisbremse/);
    expect(screen.getByRole('alert').textContent).toMatch(/höchstens/);
    const knopf = screen.getByRole('button', { name: /Inserat für/ });
    expect(knopf.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(knopf);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each(['99999999999999999', '100001'])(
    'Miete über der Obergrenze (%s): Hinweis am Feld, kein Absturz, Inserat gesperrt',
    async (eingabe) => {
      holder.store = await storeMit(mitLeererEinheit());
      render(<Vermietung />);
      fireEvent.change(screen.getByLabelText('Kaltmiete im Monat'), { target: { value: eingabe } });
      expect(screen.getByText(/Bitte einen Wert zwischen 1 und 100\.000 eingeben/)).toBeTruthy();
      const knopf = screen.getByRole('button', { name: 'Inserat schalten' });
      expect(knopf.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(knopf);
      expect(screen.queryByRole('dialog')).toBeNull();
    },
  );

  it('Inserat schalten über den Entscheidungsdialog, danach läuft das Inserat', async () => {
    holder.store = await storeMit(mitLeererEinheit());
    render(<Vermietung />);
    fireEvent.click(screen.getByRole('button', { name: /^Inserat für .* kalt schalten \(ab / }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /Selbst inserieren/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: /^Inserat für .* kalt schalten/ }));
    expect(holder.store?.get().stand?.einheiten.E1?.status).toBe('INSERIERT');
    expect(await screen.findByText(/Inserat für .* kalt geschaltet/)).toBeTruthy();
  });
});
