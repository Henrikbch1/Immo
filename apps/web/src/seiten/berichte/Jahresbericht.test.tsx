// @vitest-environment jsdom
import { jahrVon, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar, TEST_WELT } from '../abrechnung/testHilfe.ts';
import { berichtAnsicht, reflexionsFrage } from './ansicht.ts';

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

TEST_WELT_REF.welt = TEST_WELT;
const { Jahresbericht } = await import('./Jahresbericht.tsx');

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

describe('Jahresbericht: Ansicht', () => {
  it('die Posten des Wasserfalls addieren sich zum Endvermögen (auch mit Darlehen im Bestand)', () => {
    const a = berichtAnsicht(januar, jahr);
    expect(a).not.toBeNull();
    const ende = a?.wasserfall.find((z) => z.art === 'summe' && z.schluessel === 'ende')?.wertCent;
    const anfang = a?.wasserfall.find((z) => z.schluessel === 'anfang')?.wertCent ?? 0;
    const deltas = a?.wasserfall.filter((z) => z.art === 'delta').reduce((x, z) => x + z.wertCent, 0) ?? 0;
    expect(anfang + deltas).toBe(ende);
  });

  it('Summe des Wasserfalls gleich Veränderung des Vermögens; Meilensteine nur aus dem Jahr', () => {
    const a = berichtAnsicht(januar, jahr);
    const anfang = a?.wasserfall.find((z) => z.schluessel === 'anfang')?.wertCent ?? 0;
    const ende = a?.wasserfall.find((z) => z.schluessel === 'ende')?.wertCent ?? 0;
    const deltas = a?.wasserfall.filter((z) => z.art === 'delta').reduce((x, z) => x + z.wertCent, 0) ?? 0;
    expect(deltas).toBe(ende - anfang);
    for (const m of a?.meilensteine ?? []) expect(m.monatText).toContain(String(jahr));
  });

  it('vier Kennzahlen, eine Frage, keine Gedankenstriche', () => {
    const a = berichtAnsicht(januar, jahr);
    expect(a?.kennzahlen).toHaveLength(4);
    expect(a?.reflexion.endsWith('?')).toBe(true);
    expect(JSON.stringify(a)).not.toMatch(/[–—]| · /);
  });

  it('ohne Schwächen im Raster kommt die allgemeine Frage', () => {
    expect(reflexionsFrage([])).toMatch(/Entscheidung dieses Jahres/);
  });

  it('ein Jahr ohne Abschluss hat keine Ansicht', () => {
    expect(berichtAnsicht(januar, 1999)).toBeNull();
  });
});

describe('Jahresbericht-Seite', () => {
  it('zeigt Wasserfall mit Tabellen-Umschalter, Kennzahlen, Fristen und die Frage', async () => {
    holder.store = await storeMit(januar);
    const { container } = render(<Jahresbericht suche={{}} />);
    expect(screen.getByRole('heading', { level: 1, name: `Dein Investmentjahr ${jahr}` })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tabelle' }));
    const t = screen.getByRole('table', { name: /Vermögen vom Jahresanfang zum Jahresende/ });
    expect(within(t).getByText('Vermögen am Jahresende')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Die vier Zahlen des Jahres' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Eine Frage zum Mitnehmen' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Meilensteine' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Lernfortschritt' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Rückblick starten' })).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('eine Kennzahl öffnet die Erklär-Karte mit ihrer Herleitung', async () => {
    holder.store = await storeMit(januar);
    render(<Jahresbericht suche={{}} />);
    fireEvent.click(screen.getByRole('button', { name: /Wie wurde das berechnet\? Vermögen:/ }));
    const karte = screen.getByRole('dialog', { name: 'Dein Vermögen am Jahresende' });
    expect(within(karte).getByText('Guthaben auf deinem Girokonto')).toBeTruthy();
  });

  it('ohne Abschluss ein Leerzustand', async () => {
    holder.store = await storeMit({ ...januar, jahresabschluss: {} });
    render(<Jahresbericht suche={{}} />);
    expect(screen.getByText('Noch kein Jahresbericht')).toBeTruthy();
  });
});
