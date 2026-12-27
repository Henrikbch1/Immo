// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { monate, startMitObjekt, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar } from '../abrechnung/testHilfe.ts';
import { instandhaltungAnsicht } from './ansicht.ts';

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
  };
});

const { InstandhaltungBereich, InstandhaltungLeer } = await import('./Instandhaltung.tsx');

afterEach(cleanup);

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
  return store;
}

function Huelle() {
  const st = holder.store?.get().stand as Spielstand;
  return <InstandhaltungBereich stand={st} objektId="O1" />;
}

describe('Instandhaltung und Modernisierung (S-24)', () => {
  it('Ansicht: acht Bauteile, Heizung planbar, Dach gehört der Gemeinschaft, der wahre Zustand fehlt', () => {
    const a = instandhaltungAnsicht(imJanuar(), 'O1');
    expect(a?.bauteile.length).toBe(8);
    expect(a?.bauteile.find((b) => b.typ === 'HEIZUNG')?.planbar).toBe(true);
    const dach = a?.bauteile.find((b) => b.typ === 'DACH');
    expect(dach?.planbar).toBe(false);
    expect(dach?.planGrund).toMatch(/Gemeinschaft/);
    expect(JSON.stringify(a)).not.toMatch(/zustandWahr|restnutzungWahr/);
  });

  it('im Mehrfamilienhaus gehört dir das Haus, in der Eigentumswohnung nur die Wohnung', () => {
    const welt = weltMit();
    const stand = monate(startMitObjekt(welt, undefined, 'MFH'), welt, 2);
    const haus = instandhaltungAnsicht(stand, 'O1')?.bauteile ?? [];
    expect(new Set(haus.map((b) => b.eigentumText))).toEqual(new Set(['dein Haus']));
    const wohnung = instandhaltungAnsicht(imJanuar(), 'O1')?.bauteile ?? [];
    expect(wohnung.find((b) => b.typ === 'HEIZUNG')?.eigentumText).toBe('deine Wohnung');
    expect([...haus, ...wohnung].map((b) => b.erneuerungText).join()).not.toMatch(/bis zu \d+ Jahre(,|$)/);
  });

  it('Bauteilplan ist eine Tabelle, die Seite hat keine Gedankenstriche oder Mittelpunkte', async () => {
    await storeMit(imJanuar());
    const { container } = render(<Huelle />);
    const t = screen.getByRole('table', { name: /Bauteile mit Alter/ });
    expect(within(t).getAllByRole('row').length).toBe(9);
    expect(screen.getByRole('heading', { name: 'Versicherungen' })).toBeTruthy();
    expect(screen.getByText(/Steuerliche Einordnung/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('AK-S24-1: Modernisierung planen, Angebote mit Wirtschaftlichkeit sehen, beauftragen, Tracker zeigt den Schritt', async () => {
    await storeMit(imJanuar());
    const { rerender } = render(<Huelle />);
    fireEvent.change(screen.getByLabelText('Bauteil'), { target: { value: 'HEIZUNG' } });
    fireEvent.click(screen.getByRole('radio', { name: /Modernisierung/ }));
    fireEvent.click(screen.getByRole('button', { name: /Heizung: Modernisierung planen/ }));
    rerender(<Huelle />);
    fireEvent.click(screen.getByRole('button', { name: 'Drei Angebote einholen' }));
    rerender(<Huelle />);
    const artikel = screen.getByRole('article');
    const vergleich = within(artikel).getByRole('table', { name: /Drei Angebote/ });
    for (const zeile of [
      /^Preis \d/,
      /^Förderung/,
      /^Du zahlst/,
      /^Mehrmiete/,
      /^Mehr Wert/,
      /^Mehrkosten im Bau/,
    ])
      expect(within(within(vergleich).getByRole('row', { name: zeile })).getAllByRole('cell').length).toBe(3);
    // Fett ist je Zeile nur der beste Wert, beim Preis das billigste Angebot.
    const preise = within(within(vergleich).getByRole('row', { name: /^Preis \d/ })).getAllByRole('cell');
    expect(preise.filter((z) => z.className.includes('font-semibold')).length).toBe(1);
    expect(within(artikel).getAllByRole('button', { name: /beauftragen/ }).length).toBe(3);
    // Der verdeckte Risikowert erscheint nie als Zahl.
    expect(artikel.textContent).not.toMatch(/Risiko[^.]*\d+\s*%/);
    fireEvent.click(within(artikel).getByRole('button', { name: /^Angebot 2 beauftragen/ }));
    rerender(<Huelle />);
    const schritt = screen.getByRole('article').querySelector('[aria-current="step"]');
    expect(schritt?.textContent).toMatch(/Beauftragt|angekündigt/);
  });

  it('Die Gemeinschaft beschließt Dach und Fassade: kein Planen, nur der Hinweis', async () => {
    await storeMit(imJanuar());
    render(<Huelle />);
    const optionen = within(screen.getByLabelText('Bauteil')).getAllByRole('option');
    expect(optionen.map((o) => o.textContent)).not.toContain('Dach');
  });

  it('Versicherungen: Police der Gemeinschaft, Elementar abschließen und wieder kündigen', async () => {
    await storeMit(imJanuar());
    const { rerender } = render(<Huelle />);
    expect(screen.getByText(/Über die Gemeinschaft/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /^Elementarversicherung für .* im Jahr abschließen/ }),
    );
    rerender(<Huelle />);
    expect(screen.getByRole('button', { name: 'Elementarversicherung kündigen' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Elementarversicherung kündigen' }));
    rerender(<Huelle />);
    expect(screen.getByText(/Gekündigt zum/)).toBeTruthy();
  });

  it('ohne Gebäude: Leerzustand mit Erklärung', () => {
    render(<InstandhaltungLeer />);
    expect(screen.getByText('Noch kein Gebäude')).toBeTruthy();
  });
});
