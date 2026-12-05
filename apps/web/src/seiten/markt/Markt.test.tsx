// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const SEED = '00112233445566778899aabbccddeeff';
const wahl = vi.hoisted(() => ({ suche: {} as Record<string, unknown>, navigiert: [] as unknown[] }));
const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => (
    <a href={to.replace('$angebotId', params?.angebotId ?? '')}>{children}</a>
  ),
  useSearch: () => wahl.suche,
  useNavigate: () => (o: unknown) => {
    wahl.navigiert.push(o);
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
vi.mock('../../spiel/hooks.ts', async () => {
  const { useCallback, useSyncExternalStore } = await import('react');
  return {
    useBefehl: () =>
      useCallback((daten: Parameters<SpielStore['fuehreAus']>[0]) => {
        const fehler = (holder.store as SpielStore).fuehreAus(daten);
        return fehler ? { ok: false as const, fehler } : { ok: true as const };
      }, []),
    useSpielAuswahl: (sel: (z: ReturnType<SpielStore['get']>) => unknown) => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(
        s.subscribe,
        () => sel(s.get()),
        () => sel(s.get()),
      );
    },
    useVorschau: (daten: Parameters<SpielStore['vorschau']>[0] | null) =>
      daten ? (holder.store as SpielStore).vorschau(daten) : null,
  };
});
vi.mock('./MarktKarte.tsx', () => ({ default: () => <p>Karte</p> }));

const { Markt } = await import('./Markt.tsx');

async function storeMitAngeboten(monate: number): Promise<SpielStore> {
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
  for (let i = 0; i < monate; i++) store.weiter({ typ: 'MONAT' });
  return store;
}

const text = (el: Element) => (el.textContent ?? '').replace(/[  ]/g, ' ');

beforeAll(async () => {
  holder.store = await storeMitAngeboten(2);
});
afterEach(() => {
  cleanup();
  wahl.suche = {};
  wahl.navigiert = [];
});

// Rendert die ganze Angebotsliste mit echter Welt: lokal 2 bis 3 s, auf CI-Runnern länger als die 5 s Standard.
describe('Markt', { timeout: 20_000 }, () => {
  it('zeigt Liste mit Bierdeckel-Hinweis und Link auf das Exposé', () => {
    const { container } = render(<Markt />);
    expect(screen.getByRole('heading', { level: 1, name: 'Markt' })).toBeTruthy();
    const liste = screen.getByRole('list', { name: 'Angebote' });
    const links = liste.querySelectorAll('a');
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]?.getAttribute('href')).toMatch(/^\/spiel\/\$spielId\/markt\/A-R\d+/);
    const t = text(container);
    expect(t).toContain('nach Angaben im Exposé');
    expect(t).toContain('Bruttorendite');
    expect(t).not.toMatch(/[–—]/);
  });

  it('Stufe 3 zeigt den knapperen Hinweis', () => {
    const echt = holder.store as SpielStore;
    const z = echt.get();
    const stand = z.stand;
    if (!stand) throw new Error('kein Spielstand');
    const fest = { ...z, stand: { ...stand, einstellungen: { hilfestufe: 3 as const } } };
    holder.store = { ...echt, get: () => fest } as SpielStore;
    const { container } = render(<Markt />);
    holder.store = echt;
    expect(text(container)).toContain('laut Exposé');
    expect(text(container)).not.toContain('nach Angaben im Exposé');
  });

  it('Leerzustand nennt den Filter, der am meisten ausschließt, und setzt zurück', () => {
    wahl.suche = { preisMax: 1 };
    render(<Markt />);
    expect(screen.getByText('Keine Angebote mit diesen Filtern')).toBeTruthy();
    expect(screen.getByText(/Am meisten schließt der Höchstpreis aus/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Alle zurücksetzen' })[0] as HTMLElement);
    expect(wahl.navigiert.at(-1)).toMatchObject({ search: {} });
  });

  it('Filter per Tastatur: Region und Sortierung gehen in die URL', () => {
    render(<Markt />);
    const region = screen.getByLabelText('Region') as HTMLSelectElement;
    fireEvent.change(region, { target: { value: region.options[1]?.value ?? '' } });
    expect(wahl.navigiert.at(-1)).toMatchObject({ search: { region: region.options[1]?.value } });
    fireEvent.change(screen.getByLabelText('Sortierung'), { target: { value: 'preis' } });
    expect(wahl.navigiert.at(-1)).toMatchObject({ search: { sort: 'preis' } });
    fireEvent.change(screen.getByLabelText('Höchstpreis in Euro'), { target: { value: '250000' } });
    expect(wahl.navigiert.at(-1)).toMatchObject({ search: { preisMax: 250000 } });
    fireEvent.click(screen.getByLabelText('Nur neue Angebote dieses Monats'));
    expect(wahl.navigiert.at(-1)).toMatchObject({ search: { nurNeu: true } });
  });

  it('stellt die Ansicht aus dem Deep-Link wieder her', () => {
    wahl.suche = { region: 'R01', sort: 'preis' };
    render(<Markt />);
    expect((screen.getByLabelText('Region') as HTMLSelectElement).value).toBe('R01');
    expect((screen.getByLabelText('Sortierung') as HTMLSelectElement).value).toBe('preis');
  });
});
