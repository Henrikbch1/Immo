// @vitest-environment jsdom
import { cents, eur, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../../spiel/store.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ darlehenId: 'L1' }),
}));
vi.mock('../../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    spielStore: {},
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});
vi.mock('../../../spiel/hooks.ts', async () => {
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

const { Anschluss } = await import('./Anschluss.tsx');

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

const WELT = weltMit(MPB_GILT);
const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

async function storeMit(vergangen: number): Promise<SpielStore> {
  const basis = standMitDarlehen(WELT, vergangen);
  const stand: Spielstand = { ...basis, konten: { ...basis.konten, giroCent: cents(eur(10_000)) } };
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Anschluss-Assistent (S-28)', () => {
  it('Optionen als Auswahlgruppe: nichts vorgewählt, auch die robusteste nicht, Verkauf gesperrt mit Hinweis', async () => {
    holder.store = await storeMit(108);
    render(<Anschluss />);
    const gruppe = screen.getByRole('group', { name: /Wie soll es nach der Zinsbindung weitergehen/ });
    const radios = within(gruppe).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.length).toBe(5);
    expect(radios.some((r) => r.checked)).toBe(false);
    expect(screen.getByText(/Robusteste Option, wenn die Zinsen steigen/)).toBeTruthy();
    const verkauf = screen.getByRole('radio', { name: /Objekt verkaufen/ }) as HTMLInputElement;
    expect(verkauf.disabled).toBe(true);
    expect(screen.getByText(/Verkauf-Assistenten/)).toBeTruthy();
    expect(screen.getByText(/Wenn du nichts wählst/)).toBeTruthy();
  });

  it('Wählen führt über den Prüfschritt: Fokus auf „Zurück zur Bearbeitung“, erst der Primärknopf legt fest', async () => {
    holder.store = await storeMit(108);
    render(<Anschluss />);
    fireEvent.click(screen.getByRole('radio', { name: /Prolongation bei deiner Bank/ }));
    expect(screen.getAllByText(/wird zu/, { selector: 'dd' })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /Prolongation bei deiner Bank wählen/ }));
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement?.textContent).toBe('Zurück zur Bearbeitung');
    expect(aktuell().darlehen.L1?.anschluss).toBeUndefined();
    fireEvent.click(within(dialog).getByRole('button', { name: /verbindlich wählen/ }));
    expect(aktuell().darlehen.L1?.anschluss?.option).toBe('PROLONGATION');
    expect(screen.getByText('Deine Wahl steht fest')).toBeTruthy();
  });

  it('ohne gewählte Option ist der Wählen-Knopf gesperrt', async () => {
    holder.store = await storeMit(108);
    render(<Anschluss />);
    expect(screen.getByRole('button', { name: 'Anschluss wählen' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
  });

  it('keine Gedankenstriche und keine Mittelpunkte', async () => {
    holder.store = await storeMit(108);
    const { container } = render(<Anschluss />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });
});
