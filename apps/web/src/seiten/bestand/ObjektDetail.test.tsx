// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { mitLeererEinheit, TEST_WELT } from '../vermietung/testHilfe.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  ziel: [] as unknown[],
  welt: null as unknown,
}));

vi.mock('../../spiel/welt.ts', () => ({ weltDerApp: () => holder.welt }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ objektId: 'O1' }),
  useNavigate: () => (x: unknown) => {
    holder.ziel.push(x);
    return Promise.resolve();
  },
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

holder.welt = TEST_WELT;
const { ObjektDetail } = await import('./ObjektDetail.tsx');
afterEach(cleanup);

async function storeMitLeerstand(): Promise<SpielStore> {
  const stand = mitLeererEinheit();
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Objekt-Detail (S-21)', () => {
  it('Startmonat mit geerbter Wohnung: Cashflow „noch offen“ statt 0 €, nach „Weiter“ mit Zahl', async () => {
    const store = erzeugeSpielStore(
      {
        laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
        speichern: async () => {},
        loeschen: async () => {},
      },
      () => '00112233445566778899aabbccddeeff',
    );
    await store.initialisiere();
    store.starte('S5');
    holder.store = store;
    render(<ObjektDetail suche={{}} />);
    const kpi = () =>
      screen.getByText('Cashflow nach Finanzierung', { selector: 'dt' }).parentElement?.textContent;
    expect(kpi()).toBe('Cashflow nach Finanzierungnoch offender erste Monat läuft noch');
    act(() => void store.weiter({ typ: 'MONAT' }));
    expect(kpi()).toMatch(/€ im MonatIst, November 2026$/);
  });

  it('Kopf: Marktwert als Band mit Stand, Leerstandshinweis mit Kosten, Statuszeile (AK-S21-1, -3)', async () => {
    holder.store = await storeMitLeerstand();
    render(<ObjektDetail suche={{}} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Wohnung Bremen, \d+ m²$/);
    expect(screen.getByText(/^Eigentumswohnung, .* m², Baujahr \d{4}\. /)).toBeTruthy();
    const marktwert = screen.getByText('Marktwert', { selector: 'dt' }).parentElement;
    expect(marktwert?.textContent).toMatch(/ bis .*Modellwert, Stand /);
    expect(screen.getByText(/Eine Einheit steht leer\. Das kostet dich etwa/)).toBeTruthy();
    expect(screen.getAllByText(/1\sEinheit leer, wird hergerichtet/).length).toBeGreaterThan(0);
  });

  it('Reiter nach APG: Pfeiltasten wechseln, nur der aktive ist im Tab-Ablauf', async () => {
    holder.store = await storeMitLeerstand();
    holder.ziel = [];
    render(<ObjektDetail suche={{ reiter: 'ueberblick' }} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(8);
    expect(tabs.filter((t) => t.getAttribute('tabindex') === '0')).toHaveLength(1);
    fireEvent.keyDown(tabs[0] as HTMLElement, { key: 'ArrowRight' });
    expect(holder.ziel).toHaveLength(1);
    expect(JSON.stringify(holder.ziel[0])).toContain('einheiten');
  });

  it('Reiter ohne Inhalt: Leerzustand sagt, wo die Angabe heute steht', async () => {
    holder.store = await storeMitLeerstand();
    render(<ObjektDetail suche={{ reiter: 'wert' }} />);
    expect(screen.getByRole('tabpanel').textContent).toMatch(/noch leer.*Marktwert siehst du oben/);
    expect(screen.getByRole('link', { name: 'Portfolio' })).toBeTruthy();
  });

  it('Reiter Steuern (Z13): Satz zum Objekt und Link in die Steuern', async () => {
    holder.store = await storeMitLeerstand();
    render(<ObjektDetail suche={{ reiter: 'steuern' }} />);
    const feld = screen.getByRole('tabpanel');
    expect(feld.textContent).toMatch(/Steuern dieses Objekts/);
    expect(screen.getByRole('link', { name: 'Anlage V und Bescheide ansehen' })).toBeTruthy();
  });
});
