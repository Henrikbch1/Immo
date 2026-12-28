// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar, TEST_WELT } from './testHilfe.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, jahr: '2027' }));

vi.mock('../../spiel/welt.ts', () => ({
  weltDerApp: () => TEST_WELT_REF.welt,
  weltFuerNeuesSpiel: () => TEST_WELT_REF.welt,
  waehleWelt: () => {},
}));
const TEST_WELT_REF = vi.hoisted(() => ({ welt: null as unknown }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ objektId: 'O1', jahr: holder.jahr }),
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
const { Abrechnung } = await import('./Abrechnung.tsx');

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
afterEach(() => {
  cleanup();
  holder.jahr = '2027';
});

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Abrechnungs-Seite', () => {
  it('zeigt Saldo je Einheit, Positionen mit Regelverweis und die WEG-Abrechnung', async () => {
    holder.store = await storeMit(imJanuar());
    const { container } = render(<Abrechnung />);
    expect(screen.getByRole('heading', { level: 1, name: 'Nebenkostenabrechnung 2027' })).toBeTruthy();
    const je = screen.getByRole('table', { name: /Abrechnung je Einheit/ });
    expect(within(je).getByText(/Zahlen vorläufig/)).toBeTruthy();
    expect(within(je).getByText(/^bis /)).toBeTruthy();
    const pos = screen.getByRole('table', { name: /Positionen der Abrechnung/ });
    expect(within(pos).getAllByText(/Steht nicht im Katalog des § 2 BetrKV/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^Regel: /).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'WEG-Abrechnung 2027' })).toBeTruthy();
    expect(screen.getByRole('table', { name: /Plan und Ist je Position/ })).toBeTruthy();
    // Textregeln: keine Gedankenstriche, keine Mittelpunkte als Trenner.
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('Wasserfall lässt sich als Tabelle lesen', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Abrechnung />);
    expect(screen.getByRole('img', { name: /Der Mieter hat .* vorausgezahlt/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tabelle' }));
    const t = screen.getByRole('table', { name: /Vorauszahlungen, Kosten und Saldo/ });
    expect(within(t).getAllByRole('row')).toHaveLength(4);
  });

  it('O-01: der Saldo öffnet die Erklär-Karte mit Kosten und Vorauszahlungen', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Abrechnung />);
    fireEvent.click(screen.getByRole('button', { name: /berechnet\? Saldo der Abrechnung/ }));
    const karte = screen.getByRole('dialog', { name: 'Saldo der Abrechnung' });
    expect(within(karte).getByText('Vorauszahlungen deines Mieters')).toBeTruthy();
    fireEvent.click(within(karte).getByRole('button', { name: /Umgelegte Kosten/ }));
    expect(within(karte).getByText('Wasserversorgung')).toBeTruthy();
  });

  it('erstellen über den Entscheidungsdialog, danach versenden und vormerken', async () => {
    holder.store = await storeMit(imJanuar());
    render(<Abrechnung />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrechnung 2027 erstellen' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /Posten prüfen und übersetzen/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Geprüfte Abrechnung erstellen' }));
    expect(holder.store?.get().stand?.abrechnungen['NKA-MV1-2027']?.status).toBe('ERSTELLT');
    expect(await screen.findByText(/Abrechnung 2027 erstellt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abrechnung 2027 an den Mieter schicken' }));
    expect(holder.store?.get().stand?.abrechnungen['NKA-MV1-2027']?.versandMonat).toBeDefined();
    expect(
      await screen.findByText(/Versand vorgemerkt\. Die Abrechnung geht zum Monatswechsel raus/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /an den Mieter schicken/ })).toBeNull();
  });

  it('Leerzustand für ein Jahr ohne Abrechnung nennt den Grund', async () => {
    holder.store = await storeMit(imJanuar());
    holder.jahr = '2019';
    render(<Abrechnung />);
    expect(screen.getByText('Für dieses Jahr gibt es keine Abrechnung')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zum Bestand' })).toBeTruthy();
  });
});
