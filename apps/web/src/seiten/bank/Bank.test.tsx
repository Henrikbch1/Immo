// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { euro, monatLang } from '../../spiel/texte.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, navigate: vi.fn() }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => holder.navigate,
}));
vi.mock('../../komponenten/ObjektLink.tsx', () => ({
  ObjektLink: ({ children }: { children: ReactNode }) => <span>{children}</span>,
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

const { Bank } = await import('./Bank.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  holder.navigate.mockClear();
});

async function neuesSpielStore(): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    {
      laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
      speichern: async () => {},
      loeschen: async () => {},
    },
    () => '00112233445566778899aabbccddeeff',
  );
  await store.initialisiere();
  store.starte('S1');
  return store;
}

async function storeMitDarlehen(): Promise<SpielStore> {
  const stand = standMitDarlehen(weltMit(MPB_GILT), 24);
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

describe('Bank (S-29)', () => {
  it('Rahmen je Bank mit „Rahmen frei“, Beleihung, Checkliste und Bankberater statt Leerzustand', async () => {
    holder.store = await storeMitDarlehen();
    render(<Bank suche={{}} />);
    expect(screen.getAllByText('Rahmen frei', { selector: 'dt' }).length).toBe(3);
    expect(screen.getByRole('heading', { name: 'Beleihung je Objekt' })).toBeTruthy();
    const portfolio = screen
      .getByRole('heading', { name: 'Portfoliobetrachtung' })
      .closest('section') as HTMLElement;
    expect(within(portfolio).getAllByRole('listitem')).toHaveLength(4);
    expect(within(portfolio).getAllByText(/erfüllt/).length).toBe(4);
    const berater = screen
      .getByRole('heading', { name: 'Deine Bankberater' })
      .closest('section') as HTMLElement;
    expect(within(berater).getAllByRole('listitem')).toHaveLength(3);
    expect(within(berater).getAllByText('Noch nicht getroffen')).toHaveLength(3);
    expect(within(berater).getByRole('link', { name: 'Kontakte treffen' })).toBeTruthy();
    expect(berater.textContent).toContain('keinen Einfluss');
    expect(screen.queryByText(/Phase P7|Noch nicht freigeschaltet/)).toBeNull();
  });

  it('jede Zahl der Haushaltsrechnung öffnet die Erklär-Karte', async () => {
    holder.store = await storeMitDarlehen();
    render(<Bank suche={{}} />);
    const knopf = screen.getByRole('button', { name: /^Überschuss: .*Wie wurde das berechnet\?/ });
    fireEvent.click(knopf);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('keine Gedankenstriche und keine Mittelpunkte', async () => {
    holder.store = await storeMitDarlehen();
    const { container } = render(<Bank suche={{}} />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });
});

describe('Bankgespräch (S-29, Z24)', () => {
  it('Bestätigung anfragen: Der Brief nennt Kaufpreis, Rechnung und Ablauf, die Rechnung geht auf', async () => {
    holder.store = await neuesSpielStore();
    render(<Bank suche={{}} />);
    expect(screen.getByText('Noch kein Brief von der Stadtsparkasse')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bestätigung anfragen' }));
    const brief = screen.getByRole('article', { name: 'Brief der Stadtsparkasse' });
    const b = holder.store.get().stand?.bank.bestaetigungen?.B1;
    if (b?.ergebnis.typ !== 'BESTAETIGT') throw new Error('nicht bestätigt');
    expect(brief.textContent).toContain(euro(b.ergebnis.kaufpreisBisCent, true));
    expect(brief.textContent).toContain(euro(b.ergebnis.hoechstDarlehenCent, true));
    expect(brief.textContent).toContain(`Gültig bis Ende ${monatLang(b.gueltigBis)}`);
    expect(brief.textContent).toContain('keine Zusage');
    expect(brief.textContent).not.toMatch(/[–—]| · /);
    const zahl = (titel: string) => {
      const dt = [...brief.querySelectorAll('dt')].find((x) => x.textContent?.startsWith(titel));
      return Number((dt?.nextElementSibling?.textContent ?? '').replace(/^[−-]/, '-').replace(/[^\d-]/g, ''));
    };
    expect(zahl('Kaufpreis bis')).toBeGreaterThan(0);
    expect(zahl('Darlehen, höchstens') + zahl('Dein Eigenkapital') + zahl('Kaufnebenkosten')).toBe(
      zahl('Kaufpreis bis'),
    );
    fireEvent.click(within(brief).getByRole('button', { name: 'Wie wurde das berechnet?' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('zu viel Eigenkapital: Der Knopf ist gesperrt und nennt den Grund', async () => {
    holder.store = await neuesSpielStore();
    render(<Bank suche={{}} />);
    fireEvent.change(screen.getByLabelText('Eigenkapital, das du einsetzt'), {
      target: { value: '9.999.999' },
    });
    const knopf = screen.getByRole('button', { name: 'Bestätigung anfragen' });
    expect(knopf.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(knopf);
    expect(holder.store.get().stand?.bank.bestaetigungen).toBeUndefined();
  });

  it('Eingaben bleiben, wenn du die Seite verlässt', async () => {
    holder.store = await neuesSpielStore();
    render(<Bank suche={{}} />);
    fireEvent.change(screen.getByLabelText('Eigenkapital, das du einsetzt'), { target: { value: '12.000' } });
    cleanup();
    render(<Bank suche={{}} />);
    expect((screen.getByLabelText('Eigenkapital, das du einsetzt') as HTMLInputElement).value).toBe('12.000');
  });

  it('Was müsste sich ändern: zu teurer Wunsch nennt Auswege und ändert nichts am Spiel', async () => {
    holder.store = await neuesSpielStore();
    const vorher = holder.store.get().stand;
    const { container } = render(<Bank suche={{ thema: 'ziel' }} />);
    fireEvent.change(screen.getByLabelText('Kaufpreis, den du dir wünschst'), {
      target: { value: '140.000' },
    });
    expect(
      screen.getByRole('heading', { name: /bestätigt dir die Stadtsparkasse heute nicht/ }),
    ).toBeTruthy();
    expect(screen.getByText('Das würde reichen')).toBeTruthy();
    expect(holder.store.get().stand).toBe(vorher);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('Dispo kündigen: zeigt den Gewinn je Bank, kündigt und lässt sich zurücknehmen', async () => {
    holder.store = await neuesSpielStore();
    const { container } = render(<Bank suche={{ thema: 'dispo' }} />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
    fireEvent.click(screen.getByRole('button', { name: /kündigen$/ }));
    expect(holder.store.get().stand?.spieler.finanzen.dispoRahmenCent).toBe(0);
    act(() => void holder.store?.rueckgaengig());
    expect(holder.store.get().stand?.spieler.finanzen.dispoRahmenCent).toBeGreaterThan(0);
  });
});
