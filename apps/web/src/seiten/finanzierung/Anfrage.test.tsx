// @vitest-environment jsdom
import { aktiveAngebotIds, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const SEED = '00112233445566778899aabbccddeeff';
const holder = vi.hoisted(() => ({ store: null as SpielStore | null, navigate: vi.fn() }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({
    children,
    to,
    'aria-current': aktuell,
  }: {
    children: ReactNode;
    to: string;
    'aria-current'?: 'step';
  }) => (
    <a href={to} aria-current={aktuell}>
      {children}
    </a>
  ),
  useNavigate: () => holder.navigate,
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

const { Anfrage } = await import('./Anfrage.tsx');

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
  holder.navigate.mockClear();
});

async function storeMitKauf(): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    {
      laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
      speichern: async () => {},
      loeschen: async () => {},
    },
    () => SEED,
  );
  await store.initialisiere();
  store.starte('S1');
  for (let i = 0; i < 2; i++) store.weiter({ typ: 'MONAT' });
  const s = store.get().stand as Spielstand;
  const region = Object.keys(s.regionen)[0] as string;
  store.fuehreAus({ typ: 'dealStarten', angebotId: aktiveAngebotIds(s, region)[0] as string });
  return store;
}

describe('Finanzierungsanfrage (S-17)', () => {
  it('Schritt aus der URL, Fehlermeldung am Feld, Fokus auf das fehlerhafte Feld, kein Weiter bei Fehler', async () => {
    holder.store = await storeMitKauf();
    render(<Anfrage suche={{ deal: 'D1', schritt: 1 }} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Eckdaten' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /1 Eckdaten/ }).getAttribute('aria-current')).toBe('step');
    const feld = screen.getByLabelText('Darlehensbetrag') as HTMLInputElement;
    fireEvent.change(feld, { target: { value: 'abc' } });
    fireEvent.blur(feld);
    await waitFor(() => expect(feld.getAttribute('aria-invalid')).toBe('true'));
    const meldung = screen.getByRole('alert');
    expect(feld.getAttribute('aria-describedby')).toContain(meldung.id);
    expect(meldung.textContent).toMatch(/Betrag eingeben/);
    fireEvent.click(screen.getByRole('button', { name: /Weiter zu Haushaltsrechnung/ }));
    await waitFor(() => expect(document.activeElement).toBe(feld));
    expect(holder.navigate).not.toHaveBeenCalled();
  });

  it('gültige Eckdaten: Weiter führt zu Schritt 2 in der URL', async () => {
    holder.store = await storeMitKauf();
    render(<Anfrage suche={{ deal: 'D1', schritt: 1 }} />);
    fireEvent.click(screen.getByRole('button', { name: /Weiter zu Haushaltsrechnung/ }));
    await waitFor(() => expect(holder.navigate).toHaveBeenCalled());
    expect(holder.navigate.mock.calls[0]?.[0].search).toEqual({ deal: 'D1', schritt: 2 });
  });

  it('Haushaltsrechnung: jede Zeile öffnet eine Erklär-Karte, deine Rechnung neben der Bank', async () => {
    holder.store = await storeMitKauf();
    const { container } = render(<Anfrage suche={{ deal: 'D1', schritt: 2 }} />);
    expect(screen.getByText('Deine Rechnung')).toBeTruthy();
    expect(screen.getByText('So rechnet eine typische Bank')).toBeTruthy();
    for (const zeile of ['Einnahmen', 'Ausgaben', 'Kapitaldienst', 'Überschuss']) {
      const knopf = screen.getAllByRole('button', { name: new RegExp(`^${zeile}, Rechnung der Bank`) })[0];
      expect(knopf).toBeTruthy();
      fireEvent.click(knopf as HTMLElement);
      const dialog = container.ownerDocument.querySelector('dialog[open]') as HTMLDialogElement;
      expect(dialog).toBeTruthy();
      expect(within(dialog).getAllByRole('heading').length).toBeGreaterThan(0);
      fireEvent.keyDown(dialog, { key: 'Escape' });
      dialog.close();
    }
  });

  it('Banken wählen: Knopf nennt die Zahl, Absenden stellt die Anträge, Vermittler ist ein Leerzustand', async () => {
    holder.store = await storeMitKauf();
    render(<Anfrage suche={{ deal: 'D1', schritt: 4 }} />);
    expect(screen.getByText(/Das gibt es erst später im Spiel/)).toBeTruthy();
    const knopf = screen.getByRole('button', { name: 'Finanzierung bei 3 Banken anfragen' });
    expect(screen.getByText(/Antwort erwartet zwischen/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Direktbank'));
    expect(screen.getByRole('button', { name: 'Finanzierung bei 2 Banken anfragen' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Direktbank'));
    fireEvent.click(knopf);
    await waitFor(() => expect(holder.navigate).toHaveBeenCalled());
    expect(Object.keys((holder.store.get().stand as Spielstand).bank.antraege)).toHaveLength(3);
  });

  it('ohne Kauf: Leerzustand mit Hinweis', async () => {
    holder.store = await storeMitKauf();
    render(<Anfrage suche={{}} />);
    expect(screen.getByText('Zu welchem Kauf?')).toBeTruthy();
  });
});
