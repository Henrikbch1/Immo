// @vitest-environment jsdom

import { cents, fenster15Stand, type Objekt, type ObjektMangel, type Spielstand } from '@immo/sim-core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { mitLeererEinheit, TEST_WELT } from '../vermietung/testHilfe.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  ziel: [] as unknown[],
  welt: null as unknown,
}));

vi.mock('../../spiel/welt.ts', () => ({
  weltDerApp: () => holder.welt,
  weltFuerNeuesSpiel: () => holder.welt,
  waehleWelt: () => {},
}));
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

vi.mock('../../spiel/hooks.ts', async (orig) => ({
  ...(await orig<typeof import('../../spiel/hooks.ts')>()),
  useBefehl: () => (daten: Parameters<SpielStore['fuehreAus']>[0]) => {
    const fehler = (holder.store as SpielStore).fuehreAus(daten);
    return fehler ? { ok: false as const, fehler } : { ok: true as const };
  },
}));

holder.welt = TEST_WELT;
const { ObjektDetail } = await import('./ObjektDetail.tsx');
const { grenzeText } = await import('./Maengel.tsx');
afterEach(cleanup);

const storeMitLeerstand = () => storeMit(mitLeererEinheit());

async function storeMit(stand: Spielstand): Promise<SpielStore> {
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

  it('Reiter Wertentwicklung: im ersten Monat ein Hinweis, danach Zerlegung mit Tabelle als Alternative', async () => {
    holder.store = await storeMitLeerstand();
    const { unmount } = render(<ObjektDetail suche={{ reiter: 'wert' }} />);
    expect(screen.getByRole('tabpanel').textContent).toMatch(/Der erste Monat mit diesem Objekt läuft noch/);
    unmount();
    holder.store = await storeMit(monate(mitLeererEinheit(), TEST_WELT, 4));
    render(<ObjektDetail suche={{ reiter: 'wert' }} />);
    expect(screen.getByRole('img', { name: /^Seit der Übergabe im / })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Als Tabelle anzeigen' }));
    const tabelle = screen.getByRole('table', { name: 'Teile des Ertrags seit der Übergabe' });
    expect(within(tabelle).getByRole('row', { name: /^Ertrag vor Steuern/ })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Marktwert und Restschuld je Quartal' })).toBeTruthy();
  });

  it('Reiter Dokumente: Kaufvertrag mit Link in die Kaufabwicklung', async () => {
    holder.store = await storeMitLeerstand();
    render(<ObjektDetail suche={{ reiter: 'dokumente' }} />);
    expect(screen.getByRole('link', { name: 'Kaufvertrag' }).getAttribute('href')).toMatch(/kaeufe/);
    expect(screen.getByRole('link', { name: 'Exposé' })).toBeTruthy();
  });

  it('Reiter Steuern (Z13): Satz zum Objekt und Link in die Steuern', async () => {
    holder.store = await storeMitLeerstand();
    render(<ObjektDetail suche={{ reiter: 'steuern' }} />);
    const feld = screen.getByRole('tabpanel');
    expect(feld.textContent).toMatch(/Steuern dieses Objekts/);
    expect(screen.getByRole('link', { name: 'Anlage V und Bescheide ansehen' })).toBeTruthy();
  });

  describe('Mängel (ZF)', () => {
    const mitMaengeln = async (maengel: ObjektMangel[]) => {
      const stand = mitLeererEinheit();
      const o = stand.objekte.O1 as Objekt;
      const neu = { ...stand, objekte: { ...stand.objekte, O1: { ...o, maengel } } };
      const store = erzeugeSpielStore(
        {
          laden: async () => ({ ok: true, stand: neu }),
          speichern: async () => {},
          loeschen: async () => {},
        },
        () => stand.meta.seed,
      );
      await store.initialisiere();
      holder.store = store;
      return render(<ObjektDetail suche={{ reiter: 'ueberblick' }} />);
    };
    const bereich = () => screen.getByRole('region', { name: 'Mängel' });

    it('Steuergrenze: Betrag nach der Sanierung, darüber die Folge, außerhalb der drei Jahre nichts', async () => {
      await mitMaengeln([]);
      const s = holder.store?.get().stand as Spielstand;
      const f = fenster15Stand(s, 'O1', s.uhr.monat);
      const schwelle = f?.schwelleCent as number;
      expect(grenzeText(s, 'O1', schwelle - (f?.verbrauchtCent as number))).toContain(
        'zählen zur Steuergrenze',
      );
      expect(grenzeText(s, 'O1', schwelle + 1)).toContain('über die Abschreibung statt sofort');
      const spaeter = { ...s, uhr: { ...s.uhr, monat: ((f?.ende as number) + 1) as typeof s.uhr.monat } };
      expect(grenzeText(spaeter, 'O1', schwelle)).toBeNull();
    });

    it('ein verdeckter Mangel sieht genauso aus wie keiner (INV-09)', async () => {
      const a = await mitMaengeln([]);
      const ohne = bereich().textContent;
      expect(ohne).toContain('Das heißt nicht, dass es keinen gibt.');
      a.unmount();
      await mitMaengeln([{ code: 'FEUCHTE', kostenCent: cents(712_300), status: 'VERDECKT' }]);
      expect(bereich().textContent).toBe(ohne);
    });

    it('Feuchte: Kosten und Folge stehen da, nach dem Auftrag läuft die Sanierung und der Knopf ist weg', async () => {
      await mitMaengeln([{ code: 'FEUCHTE', kostenCent: cents(712_300), status: 'AKUT' }]);
      const text = () => (bereich().textContent ?? '').replace(/[\u00a0\u202f]/g, ' ');
      expect(text()).toContain('7.123 €');
      expect(text()).toContain('(geschätzt)');
      expect(text()).toMatch(/Steuergrenze .*\(15 % der Gebäudekosten\)/);
      const knopf = screen.getByRole('button', { name: /sanieren lassen, fertig im/ });
      act(() => fireEvent.click(knopf));
      expect(text()).toContain('Die Sanierung läuft');
      expect(screen.queryByRole('button', { name: /sanieren lassen/ })).toBeNull();
      expect(text()).not.toMatch(/[–—]| · /);
    });
  });
});
