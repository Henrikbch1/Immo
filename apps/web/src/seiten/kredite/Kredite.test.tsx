// @vitest-environment jsdom
import { cents, eur, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ darlehenId: 'L1' }),
}));
vi.mock('../../komponenten/ObjektLink.tsx', () => ({
  ObjektLink: ({ children }: { children: ReactNode }) => <span>{children}</span>,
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

const { DarlehenDetail } = await import('./DarlehenDetail.tsx');
const { Kredite } = await import('./Kredite.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});
afterEach(cleanup);

const WELT = weltMit(MPB_GILT);
const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

async function storeMit(giro: number, reserve: number): Promise<SpielStore> {
  const basis = standMitDarlehen(WELT, 24);
  const stand: Spielstand = {
    ...basis,
    konten: { ...basis.konten, giroCent: cents(giro) },
    einstellungen: { ...basis.einstellungen, reserveSchwelleCent: cents(reserve) },
  };
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Kredite (S-28)', () => {
  it('Tabelle mit freier Sondertilgung, Bindungskalender als Satz und Link zum Anschluss', async () => {
    holder.store = await storeMit(eur(100_000), eur(1_000));
    render(<Kredite stand={aktuell()} />);
    expect(screen.getByRole('columnheader', { name: 'Sondertilgung frei' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Darlehen L1' })).toBeTruthy();
    expect(screen.getByText(/^1 Darlehen endet \d{4}$/)).toBeTruthy();
  });

  it('Leerzustand nennt den Weg: Kredite entstehen über Finanzierungsanfragen', async () => {
    holder.store = await storeMit(eur(100_000), eur(1_000));
    const leer = { ...aktuell(), darlehen: {} };
    render(<Kredite stand={leer} />);
    expect(screen.getByText(/Kredite entstehen über Finanzierungsanfragen/)).toBeTruthy();
  });
});

describe('Darlehen im Detail (S-28)', () => {
  it('Tilgungsplan in Jahren, Monate klappen auf', async () => {
    holder.store = await storeMit(eur(100_000), eur(1_000));
    render(<DarlehenDetail />);
    const tabelle = screen.getByRole('table', { name: /je Kalenderjahr/ });
    const knopf = within(tabelle).getAllByRole('button')[0] as HTMLElement;
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    const zeilenVorher = within(tabelle).getAllByRole('row').length;
    fireEvent.click(knopf);
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    expect(within(tabelle).getAllByRole('row').length).toBeGreaterThan(zeilenVorher);
  });

  it('Sondertilgung im Recht: Wirkung steht da, Buchen mindert die Restschuld ohne Prüfschritt', async () => {
    holder.store = await storeMit(eur(100_000), eur(1_000));
    render(<DarlehenDetail />);
    fireEvent.change(screen.getByLabelText('Betrag der Sondertilgung'), { target: { value: '5.000' } });
    expect(screen.getByText(/sparst du .* Zinsen/)).toBeTruthy();
    const vorher = aktuell().darlehen.L1?.restschuldCent ?? 0;
    fireEvent.click(screen.getByRole('button', { name: /5\.000,00.* zurückzahlen|5\.000.* zurückzahlen/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(aktuell().darlehen.L1?.restschuldCent).toBe(vorher - eur(5_000));
  });

  it('AK-S28-4: unter der Reserve-Schwelle öffnet der Prüfschritt, gebucht wird erst dort', async () => {
    holder.store = await storeMit(eur(6_000), eur(5_000));
    render(<DarlehenDetail />);
    fireEvent.change(screen.getByLabelText('Betrag der Sondertilgung'), { target: { value: '5.000' } });
    const vorher = aktuell().darlehen.L1?.restschuldCent ?? 0;
    fireEvent.click(screen.getByRole('button', { name: /zurückzahlen/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/unter deiner Reserve-Schwelle/)).toBeTruthy();
    expect(document.activeElement?.textContent).toBe('Zurück zur Bearbeitung');
    expect(aktuell().darlehen.L1?.restschuldCent).toBe(vorher);
    fireEvent.click(within(dialog).getByRole('button', { name: /zurückzahlen/ }));
    expect(aktuell().darlehen.L1?.restschuldCent).toBe(vorher - eur(5_000));
  });

  it('keine Gedankenstriche und keine Mittelpunkte in der Seite', async () => {
    holder.store = await storeMit(eur(100_000), eur(1_000));
    const { container } = render(<DarlehenDetail />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });
});
