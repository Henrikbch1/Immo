// @vitest-environment jsdom
import { cents, monatsSchritt, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { entscheidungAnsicht } from '../finanzierung/entscheidungAnsicht.ts';
import { mitAntworten, tue, WELT } from '../finanzierung/testHilfe.ts';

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

const { Tracker } = await import('./Tracker.tsx');
const { Kaeufe } = await import('./Kaeufe.tsx');
const { KaufBereich } = await import('./KaufBereich.tsx');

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

function bisTermin(): Spielstand {
  const s0 = mitAntworten();
  const k = entscheidungAnsicht(s0, 'D1').karten.find((x) => x.annehmen);
  if (!k?.annehmen) throw new Error('keine Zusage');
  let s = tue(s0, k.annehmen.daten);
  const angebot = s.angebote[s.deals.D1?.angebotId as string];
  s = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: angebot?.preisCent as number });
  for (let i = 0; i < 6 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, WELT);
  return s;
}

describe('Kauf-Tracker (S-19)', () => {
  it('Schritte als geordnete Liste, aktiver Schritt mit aria-current, Status als Text (AK-S19-2)', async () => {
    holder.store = await storeMit(bisTermin());
    render(<Tracker />);
    const liste = screen.getByRole('list', { name: 'Schritte' });
    expect(liste.tagName).toBe('OL');
    const punkte = within(liste).getAllByRole('listitem');
    expect(punkte).toHaveLength(9);
    const aktiv = punkte.filter((p) => p.getAttribute('aria-current') === 'step');
    expect(aktiv).toHaveLength(1);
    expect(aktiv[0]?.textContent).toContain('Beurkundung');
    expect(aktiv[0]?.textContent).toContain('Status: aktiv');
    const jetzt = screen.getByRole('region', { name: /Jetzt dran: Beurkundung/ });
    expect(jetzt.textContent).toContain('Akteur: Notar');
    expect(punkte[0]?.textContent).toContain('erledigt');
  });

  it('Beurkunden nur über den Prüfschritt: Zusammenfassung, Fokus auf Zurück, Enter löst nichts aus (AK-S19-3)', async () => {
    holder.store = await storeMit(bisTermin());
    render(<Tracker />);
    expect(aktuell().deals.D1?.unter).toBe('TERMIN');
    fireEvent.click(screen.getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ }));
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement?.textContent).toBe('Zurück zur Bearbeitung');
    expect(within(dialog).getAllByText(/^Kaufpreis:/).length).toBeGreaterThan(0);
    expect(within(dialog).getByText(/^Eigenanteil:/)).toBeTruthy();
    fireEvent.keyDown(document.activeElement as Element, { key: 'Enter' });
    expect(aktuell().deals.D1?.unter).toBe('TERMIN');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ }));
    expect(aktuell().deals.D1?.unter).toBe('BEURKUNDET');
  });

  it('Erwartung wird mit dem Befehl gespeichert', async () => {
    holder.store = await storeMit(bisTermin());
    render(<Tracker />);
    fireEvent.click(screen.getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Erwartung notieren/), {
      target: { value: 'Die Miete steigt.' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ }));
    expect(aktuell().deals.D1?.erwartung?.text).toBe('Die Miete steigt.');
  });

  it('Zurücktreten vor der Beurkundung, danach nur noch die Begründung', async () => {
    holder.store = await storeMit(bisTermin());
    const { unmount } = render(<Tracker />);
    expect(screen.getByRole('button', { name: 'Vom Kauf zurücktreten' })).toBeTruthy();
    unmount();
    const s = tue(bisTermin(), { typ: 'beurkunden', dealId: 'D1' });
    holder.store = await storeMit(s);
    render(<Tracker />);
    expect(screen.queryByRole('button', { name: 'Vom Kauf zurücktreten' })).toBeNull();
    expect(screen.getByText(/Zurücktreten geht nicht mehr/)).toBeTruthy();
  });

  it('Liste der Käufe verlinkt auf den Tracker', async () => {
    holder.store = await storeMit(bisTermin());
    render(<Kaeufe />);
    expect(screen.getByRole('heading', { name: 'Laufende Käufe' })).toBeTruthy();
    expect(screen.getAllByRole('link')[0]?.getAttribute('href')).toContain('kaeufe');
  });
});

describe('Gebot im Exposé (S-18)', () => {
  function ohneGebot(): Spielstand {
    const s = mitAntworten();
    return s;
  }

  it('Gebot über den Dialog: Höchstpreis neben dem Feld, Knopf nennt den Betrag, danach steht es im Verlauf', async () => {
    const s = ohneGebot();
    holder.store = await storeMit(s);
    const angebotId = s.deals.D1?.angebotId as string;
    render(<KaufBereich stand={aktuell()} angebotId={angebotId} />);
    fireEvent.click(screen.getByRole('button', { name: 'Gebot abgeben' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Dein Höchstpreis')).toBeTruthy();
    const knopf = within(dialog).getByRole('button', {
      name: /^Gebot über .+ abgeben \(bindet dich nicht, erst der Notarvertrag\)$/,
    });
    expect(knopf).toBeTruthy();
    fireEvent.click(knopf);
    expect(aktuell().deals.D1?.gebote).toHaveLength(1);
  });

  it.each(['100000001', '99999999999999'])(
    'Gebot über der Obergrenze (%s): kein Absturz, Knopf gesperrt mit Grund (B-03, B-13)',
    async (eingabe) => {
      holder.store = await storeMit(ohneGebot());
      render(<Tracker />);
      fireEvent.click(screen.getByRole('button', { name: 'Gebot abgeben' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText('Dein Gebot'), { target: { value: eingabe } });
      const knopf = within(dialog).getByRole('button', { name: /^Gebot/ });
      expect(knopf.getAttribute('aria-disabled')).toBe('true');
      expect(within(dialog).getByRole('status').textContent).toBe(
        'Gib einen Betrag in ganzen Euro bis 100.000.000 € ein.'.replace(' €', '\u00a0€'),
      );
      fireEvent.click(knopf);
      expect(aktuell().deals.D1?.gebote).toHaveLength(0);
    },
  );

  it('Tracker vor der Einigung: „Jetzt dran: Preis verhandeln“ mit Gebot, Angebotspreis und Höchstpreis', async () => {
    holder.store = await storeMit(ohneGebot());
    render(<Tracker />);
    const jetzt = screen.getByRole('region', { name: 'Jetzt dran: Preis verhandeln' });
    expect(jetzt.textContent).toContain('Angebotspreis');
    expect(jetzt.textContent).toContain('Dein Höchstpreis');
    const liste = screen.getByRole('list', { name: 'Schritte' });
    expect(
      within(liste)
        .getAllByRole('listitem')
        .filter((p) => p.getAttribute('aria-current')),
    ).toHaveLength(0);
    fireEvent.click(within(jetzt).getByRole('button', { name: 'Gebot abgeben' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /^Gebot über .+ abgeben \(bindet dich nicht, erst der Notarvertrag\)$/,
      }),
    );
    expect(aktuell().deals.D1?.gebote).toHaveLength(1);
  });

  it('Gegenangebot direkt annehmen (S-18), Verlauf und Konkurrenzlage je Runde, Status als höfliche Live-Region', async () => {
    const s0 = ohneGebot();
    const d = s0.deals.D1;
    if (!d) throw new Error('kein Kauf');
    const monat = s0.uhr.monat;
    const gebote = [1, 2, 3].map((runde) => ({
      monat,
      runde,
      preisCent: cents(100_000_00 + runde),
      antwort: 'GEGEN' as const,
      gegenCent: cents(120_000_00),
    }));
    holder.store = await storeMit({
      ...s0,
      deals: { ...s0.deals, D1: { ...d, status: 'VERHANDLUNG', gebote } },
    });
    render(<Tracker />);
    const jetzt = screen.getByRole('region', { name: 'Jetzt dran: Preis verhandeln' });
    expect(within(jetzt).getByRole('status')).toBeTruthy();
    expect(within(jetzt).getAllByRole('listitem').length).toBeGreaterThanOrEqual(3);
    expect(jetzt.textContent).toContain('Du verhandelst schon 3 Runden');
    fireEvent.click(within(jetzt).getByRole('button', { name: /^Gegenangebot über 120\.000\s€ annehmen/ }));

    expect(aktuell().deals.D1?.einigungCent).toBe(120_000_00);
  });

  it('Ohne Kauf: „Kauf starten“ legt den Kauf an', async () => {
    const s0 = mitAntworten();
    const s: Spielstand = { ...s0, deals: {}, bank: { ...s0.bank, antraege: {} } };
    holder.store = await storeMit(s);
    const angebotId = s0.deals.D1?.angebotId as string;
    render(<KaufBereich stand={aktuell()} angebotId={angebotId} />);
    fireEvent.click(screen.getByRole('button', { name: 'Kauf starten' }));
    expect(Object.keys(aktuell().deals)).toHaveLength(1);
  });
});
