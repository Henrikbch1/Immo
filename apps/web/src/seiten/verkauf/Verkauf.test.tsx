// @vitest-environment jsdom
import { cents, type Spielstand, type VerkaufsAbschluss } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  MPB_GILT,
  monate,
  startMitObjekt,
  weltMit,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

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
    useVorschau: () => null,
  };
});

const { Verkauf } = await import('./Verkauf.tsx');
const { Kaeuferbroschuere } = await import('./Kaeuferbroschuere.tsx');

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

const WELT = weltMit(MPB_GILT);
const aktuell = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

async function store(stand = standMitDarlehen(WELT, 24)): Promise<SpielStore> {
  const s = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await s.initialisiere();
  return s;
}

describe('Verkauf-Assistent (S-26)', () => {
  it('zeigt Wert, Netto je Vertriebsweg und den Inserieren-Knopf mit dem Preis', async () => {
    holder.store = await store();
    render(<Verkauf />);
    expect(screen.getByRole('heading', { name: 'Verkaufen' })).toBeTruthy();
    expect(screen.getByText(/Was dein Objekt wert ist/)).toBeTruthy();
    expect(screen.getAllByText(/Ohne Makler blieben dir|Mit Makler blieben dir/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Objekt für .* inserieren/ })).toBeTruthy();
  });

  it('Inserieren geht über den Prüfschritt und startet den Verkauf; danach erscheint der Verlauf', async () => {
    holder.store = await store();
    render(<Verkauf />);
    fireEvent.click(screen.getByRole('button', { name: /Objekt für .* inserieren/ }));
    const dialog = screen.getByRole('dialog');
    expect(Object.keys(aktuell().verkauf.vorgaenge)).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: /inserieren$/ }));
    expect(aktuell().verkauf.vorgaenge.V1?.status).toBe('VORBEREITUNG');
    expect(screen.getByText('Dein Verkauf läuft')).toBeTruthy();
  });

  it('Gutachten beauftragen bucht nach dem Prüfschritt das Honorar und ersetzt den Knopf durch den Hinweis', async () => {
    holder.store = await store();
    const vorher = aktuell().konten.giroCent;
    render(<Verkauf />);
    fireEvent.click(screen.getByRole('button', { name: /Gutachten beauftragen für/ }));
    expect(aktuell().konten.giroCent).toBe(vorher);
    fireEvent.click(screen.getByRole('button', { name: 'Gutachten beauftragen' }));
    expect(aktuell().konten.giroCent).toBeLessThan(vorher);
    expect(screen.getByText(/Dein Gutachten ist bestellt/)).toBeTruthy();
  });

  it('nach dem Vollzug zeigt die Seite den Erlös statt einer Sackgasse', async () => {
    const basis = standMitDarlehen(WELT, 24);
    const objekt = basis.objekte.O1;
    if (!objekt) throw new Error('Testbestand ohne O1');
    const { O1: _entfernt, ...rest } = basis.objekte;
    const abschluss: VerkaufsAbschluss = {
      objektId: 'O1',
      vorgangId: 'V1',
      monat: basis.uhr.monat,
      kanal: 'MAKLER',
      wasserfall: {
        preisCent: cents(20000000),
        maklerCent: cents(714000),
        inseratCent: cents(0),
        notarLoeschungCent: cents(60000),
        restschuldCent: cents(15000000),
        vfeCent: cents(0),
        steuerCent: cents(0),
        kautionUndAbgrenzungCent: cents(0),
        nettoCent: cents(4226000),
      },
      objekt,
      einheiten: [],
      spekulation: { gewinnCent: cents(0), steuerfrei: true, grund: 'FRIST' },
    };
    const stand: Spielstand = {
      ...basis,
      objekte: rest,
      verkauf: { ...basis.verkauf, vollzogen: { O1: abschluss } },
    };
    const s = erzeugeSpielStore(
      { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
      () => stand.meta.seed,
    );
    await s.initialisiere();
    holder.store = s;
    render(<Verkauf />);
    expect(screen.getByRole('heading', { level: 1, name: /^Geschlossene Akte: Wohnung/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /^Woraus der (Gewinn|Verlust) besteht$/ })).toBeTruthy();
    expect(screen.getByText('Netto auf deinem Konto')).toBeTruthy();
    expect(screen.getByText(/Das Objekt gehört dir nicht mehr/)).toBeTruthy();
  });

  it('keine Gedankenstriche und keine Mittelpunkte', async () => {
    holder.store = await store();
    const { container } = render(<Verkauf />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });
});

describe('Käuferbroschüre (S-26)', () => {
  it('nennt bei einer Eigentumswohnung das Hausgeld und behauptet vor der ersten Abrechnung nichts Falsches', async () => {
    const abgerechnet = monate(startMitObjekt(WELT), WELT, 2);
    holder.store = await store(abgerechnet);
    render(<Kaeuferbroschuere />);
    expect(screen.getByText('Hausgeld im Monat')).toBeTruthy();
    cleanup();
    // Die Gemeinschaft entsteht erst mit dem ersten Monatsabschluss nach der Übergabe.
    holder.store = await store({ ...abgerechnet, weg: {} });
    render(<Kaeuferbroschuere />);
    expect(screen.getByText(/Das Hausgeld steht nach dem ersten Monatsabschluss hier/)).toBeTruthy();
    expect(screen.queryByText(/einzigen Eigentümer/)).toBeNull();
  });
});
