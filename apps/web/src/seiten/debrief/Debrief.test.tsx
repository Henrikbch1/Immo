// @vitest-environment jsdom
import { jahrVon, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar, TEST_WELT } from '../abrechnung/testHilfe.ts';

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
const { Debrief } = await import('./Debrief.tsx');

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

const januar = imJanuar();
const jahr = jahrVon(januar.uhr.monat) - 1;
const abschluss = () =>
  ((holder.store as SpielStore).get().stand as Spielstand).jahresabschluss[String(jahr)];

describe('Debrief-Seite', () => {
  it('fünf Karten, Fokus auf der Überschrift der neuen Karte, überspringen immer sichtbar (AK-O09-2)', async () => {
    holder.store = await storeMit(januar);
    const { container } = render(<Debrief suche={{}} />);
    expect(screen.getByText(/Karte 1 von 5/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Dein Jahr in Zahlen' })).toBeTruthy();
    for (const titel of [
      'Was war geplant?',
      'Was ist passiert?',
      'Wie sah es in fünf Bereichen aus?',
      'Was machst du anders?',
    ]) {
      expect(screen.getByRole('button', { name: 'Rückblick überspringen' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Nächste Karte' }));
      const h = screen.getByRole('heading', { level: 1, name: titel });
      expect(document.activeElement).toBe(h);
    }
    expect(screen.queryByRole('button', { name: 'Nächste Karte' })).toBeNull();
    expect(container.textContent).not.toMatch(/[–—]| · /);
    expect(container.textContent).not.toMatch(/Punkte|Gesamtnote/);
  });

  it('Karte 4 nennt je Bereich Stufe und Begründung', async () => {
    holder.store = await storeMit(januar);
    render(<Debrief suche={{}} />);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Nächste Karte' }));
    expect(screen.getByText('Liquiditätsvorsorge')).toBeTruthy();
    expect(screen.getByText('Risikostreuung')).toBeTruthy();
    expect(screen.getByText(/Das ist keine Note/)).toBeTruthy();
  });

  it('später fortsetzen merkt die Karte; der Rückblick macht dort weiter', async () => {
    holder.store = await storeMit(januar);
    const erste = render(<Debrief suche={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nächste Karte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nächste Karte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Später fortsetzen' }));
    expect(screen.getByRole('heading', { name: 'Dein Rückblick wartet auf dich' })).toBeTruthy();
    expect(abschluss()?.karte).toBe(2);
    expect(abschluss()?.debrief).toBe('OFFEN');
    erste.unmount();
    render(<Debrief suche={{}} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Was ist passiert?' })).toBeTruthy();
  });

  it('nach dem Rückblick ist ein guter Moment zum Aufhören, solange nichts auf dich wartet', async () => {
    const ruhig = Object.fromEntries(
      Object.entries(januar.posteingang).map(([id, n]) => [id, { ...n, status: 'ENTSCHIEDEN' as const }]),
    ) as Spielstand['posteingang'];
    holder.store = await storeMit({ ...januar, posteingang: ruhig });
    render(<Debrief suche={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rückblick überspringen' }));
    const satz = await screen.findByText('Hier kannst du gut aufhören.');
    expect(satz.parentElement?.textContent).toMatch(
      /Dein Spiel ist gespeichert\. Beim nächsten Mal steht an: \S.+\.$/,
    );
  });

  it('überspringen bestraft nicht und bleibt fortsetzbar', async () => {
    holder.store = await storeMit(januar);
    render(<Debrief suche={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rückblick überspringen' }));
    expect(screen.getByRole('heading', { name: 'Rückblick übersprungen' })).toBeTruthy();
    expect(screen.getByText(/Das ist in Ordnung/)).toBeTruthy();
    expect(abschluss()?.debrief).toBe('UEBERSPRUNGEN');
  });

  it('der Vorsatz lässt sich aus einem Vorschlag wählen und speichern', async () => {
    holder.store = await storeMit(januar);
    render(<Debrief suche={{}} />);
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Nächste Karte' }));
    const knopf = screen.getByRole('button', {
      name: new RegExp(`Vorsatz speichern und ${jahr + 1} beginnen`),
    });
    expect(knopf.getAttribute('aria-disabled')).toBe('true');
    fireEvent.change(screen.getByLabelText(`Dein Vorsatz fürs Jahr ${jahr + 1}`), {
      target: { value: 'Reserve aufbauen' },
    });
    fireEvent.click(knopf);
    expect(await screen.findByRole('heading', { name: 'Vorsatz gespeichert' })).toBeTruthy();
    expect(abschluss()?.vorsatz).toBe('Reserve aufbauen');
    expect(abschluss()?.debrief).toBe('ABGESCHLOSSEN');
  });

  it('ohne Abschluss ein Leerzustand mit Weg zurück', async () => {
    holder.store = await storeMit({ ...januar, jahresabschluss: {} });
    render(<Debrief suche={{}} />);
    expect(screen.getByText('Noch kein Rückblick')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zum Cockpit' })).toBeTruthy();
  });
});
