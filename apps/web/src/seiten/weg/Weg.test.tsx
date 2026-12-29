// @vitest-environment jsdom
import { BETRKV_KATALOG, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar, TEST_WELT } from '../abrechnung/testHilfe.ts';
import { mitAntrag } from './testHilfe.ts';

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
    useVorschau: (daten: Parameters<SpielStore['vorschau']>[0] | null) =>
      daten ? (holder.store as SpielStore).vorschau(daten) : null,
  };
});

TEST_WELT_REF.welt = TEST_WELT;
const { WegBereich, WegLeer } = await import('./Weg.tsx');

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

describe('WEG-Bereich (S-25)', () => {
  it('O-01: Hausgeld und Rücklagen-Anteil öffnen die Erklär-Karte mit Rechenweg', () => {
    render(<WegBereich stand={imJanuar()} objektId="O1" />);
    fireEvent.click(screen.getByRole('button', { name: /berechnet\? Hausgeld im Monat/ }));
    const karte = screen.getByRole('dialog', { name: 'Hausgeld im Monat' });
    expect(within(karte).getByText(/Miteigentumsanteil/)).toBeTruthy();
    // jede Position ist antippbar und zeigt Plan mal Anteil
    fireEvent.click(within(karte).getByRole('button', { name: /Hauswart/ }));
    expect(within(karte).getByText('Wirtschaftsplan der Gemeinschaft im Monat')).toBeTruthy();
    fireEvent.click(within(karte).getByRole('button', { name: 'Erklärung schließen' }));
    fireEvent.click(screen.getByRole('button', { name: /berechnet\? Dein Anteil an der Rücklage/ }));
    expect(screen.getByRole('dialog', { name: 'Dein Anteil an der Rücklage' })).toBeTruthy();
  });

  it('AK-S25-1: jede Hausgeldposition zeigt umlagefähig ja oder nein und eine Begründung', async () => {
    const s = imJanuar();
    const { container } = render(<WegBereich stand={s} objektId="O1" />);
    const t = screen.getByRole('table', { name: /Hausgeld je Position/ });
    const zeilen = within(t).getAllByRole('row').slice(1);
    expect(zeilen.length).toBeGreaterThan(8);
    for (const z of zeilen) {
      const zellen = within(z).getAllByRole('cell');
      expect(['ja', 'nein']).toContain(zellen[1]?.textContent);
      expect(zellen[2]?.textContent?.length).toBeGreaterThan(20);
    }
    expect(BETRKV_KATALOG.RUECKLAGE.umlagefaehig).toBe(false);
    expect(within(t).getByText(/Vermögensaufbau der Gemeinschaft/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Rücklage der Gemeinschaft' })).toBeTruthy();
    expect(screen.getByText(/nichts mit der Instandhaltungsreserve zu tun/)).toBeTruthy();
    expect(screen.getByText('Jahresabrechnung 2027 der Gemeinschaft')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Abrechnung 2027/ })).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('ohne Gemeinschaft erklärt der Bereich, wann er wichtig wird', () => {
    render(<WegLeer />);
    expect(screen.getByText('Noch keine Gemeinschaft')).toBeTruthy();
    expect(screen.getByText(/sobald du eine Eigentumswohnung besitzt/)).toBeTruthy();
  });

  it('Abstimmung über den Entscheidungsdialog mit Folgen, die Stimme lässt sich ändern', async () => {
    const { s } = mitAntrag();
    holder.store = await storeMit(s);
    function Huelle() {
      const st = holder.store?.get().stand as Spielstand;
      return <WegBereich stand={st} objektId="O1" />;
    }
    const { rerender } = render(<Huelle />);
    expect(screen.getByText(/Du hast noch nicht abgestimmt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abstimmen' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByText(/Wird der Antrag beschlossen, zahlst du/).length).toBeGreaterThan(0);
    fireEvent.click(within(dialog).getByRole('radio', { name: /Dafür stimmen/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: /^Dafür stimmen \(Sonderumlage/ }));
    const weg = Object.values(holder.store?.get().stand?.weg ?? {})[0];
    expect(weg?.beschluesse[0]?.spielerStimme).toBe('ZUSTIMMEN');
    rerender(<Huelle />);
    expect(screen.getByText(/Deine Stimme: dafür/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stimme ändern' })).toBeTruthy();
    expect(await screen.findByText(/Du kannst sie bis zur Versammlung ändern/)).toBeTruthy();
  });
});
