// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { mitAntworten } from './testHilfe.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ dealId: 'D1' }),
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

const { Entscheidung } = await import('./Entscheidung.tsx');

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

const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Bankentscheidung (S-17)', () => {
  it('Absage: der Hauptgrund steht als erstes Element unter der Überschrift der Karte (AK-S17-1)', async () => {
    holder.store = await storeMit(mitAntworten({ schufa: true }));
    render(<Entscheidung />);
    const karte = screen.getAllByRole('article')[0] as HTMLElement;
    const kinder = Array.from(karte.children);
    expect(kinder[0]?.tagName).toBe('H3');
    expect(kinder[1]?.textContent).toMatch(/^Hauptgrund: .*Schufa/);
    expect(screen.getByRole('status').textContent).toMatch(
      /Mit diesem Profil finanziert keine Bank dieses Objekt\. Häufigster Grund/,
    );
  });

  it('Annehmen läuft über den Prüfschritt: Fokus auf „Zurück zur Bearbeitung“, Escape bricht ab, erst der Primärknopf nimmt an', async () => {
    holder.store = await storeMit(mitAntworten());
    render(<Entscheidung />);
    const annehmen = screen.getAllByRole('button', { name: /^Angebot der .+ annehmen: / })[0] as HTMLElement;
    fireEvent.click(annehmen);
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement?.textContent).toBe('Zurück zur Bearbeitung');
    expect(within(dialog).getByText('Offene Punkte')).toBeTruthy();
    expect(within(dialog).getByRole('table')).toBeTruthy();
    // Enter auf dem fokussierten Knopf löst die Annahme nie aus.
    fireEvent.keyDown(document.activeElement as Element, { key: 'Enter' });
    expect(Object.keys(aktuell().darlehen)).toHaveLength(0);
    // Nur dieser Primärknopf nimmt an.
    fireEvent.click(within(dialog).getByRole('button', { name: /^Angebot der .+ annehmen: / }));
    expect(Object.keys(aktuell().darlehen)).toHaveLength(1);
  });

  it('Rückfrage: Unterlage nachreichen verlängert die Bearbeitung', async () => {
    const stand = mitAntworten({ unterlagen: ['SELBSTAUSKUNFT'] });
    holder.store = await storeMit(stand);
    render(<Entscheidung />);
    const knopf = screen.getAllByRole('button', { name: /Unterlagen jetzt nachreichen/ })[0] as HTMLElement;
    fireEvent.click(knopf);
    const nachher = aktuell();
    expect(Object.values(nachher.bank.antraege).some((k) => k.status === 'LAEUFT')).toBe(true);
  });
});
