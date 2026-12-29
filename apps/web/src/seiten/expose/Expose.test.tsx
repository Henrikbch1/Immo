// @vitest-environment jsdom
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const SEED = '00112233445566778899aabbccddeeff';
const holder = vi.hoisted(() => ({ store: null as SpielStore | null, id: '' }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ angebotId: holder.id }),
  useRouter: () => ({ history: { back: () => {} } }),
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

const { Expose } = await import('./Expose.tsx');

const text = (el: Element) => (el.textContent ?? '').replace(/[  ]/g, ' ');
const stand = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;

/** Angebot, dessen wahre Fläche vom Exposé abweicht und das noch ein paar Monate auf dem Markt bleibt. */
function praepariert(s: Spielstand) {
  for (const a of Object.values(s.angebote)) {
    if (a.status === 'AKTIV' && a.wahr.flaecheM2x100 !== a.expose.flaecheM2x100) return a;
  }
  throw new Error('kein präpariertes Angebot');
}

function fmtFlaeche(m2x100: number): string {
  const n = m2x100 % 100 === 0 ? String(m2x100 / 100) : String(m2x100 / 100).replace('.', ',');
  return `${n} m²`;
}

beforeAll(() => {
  // jsdom kennt showModal und close nicht.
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

async function neuerStore(): Promise<SpielStore> {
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
  for (let i = 0; i < 2; i++) store.weiter({ typ: 'MONAT' });
  return store;
}

describe('Exposé (S-13)', () => {
  it('ordnet nur ein, was noch zu haben ist: Weggekauftes ist nicht mehr am Markt', async () => {
    const store = await neuerStore();
    const s = store.get().stand as Spielstand;
    const a = praepariert(s);
    holder.id = a.id;
    holder.store = store;
    render(<Expose />);
    expect(screen.getByRole('heading', { name: 'Inserate und Preis' })).toBeTruthy();
    cleanup();
    const weg = {
      ...store.get(),
      stand: { ...s, angebote: { ...s.angebote, [a.id]: { ...a, status: 'WEGGEKAUFT' as const } } },
    };
    holder.store = { ...store, get: () => weg };
    const { container } = render(<Expose />);
    expect(text(container)).toContain('Ein anderer Käufer hat den Zuschlag bekommen.');
    expect(screen.queryByRole('heading', { name: 'Inserate und Preis' })).toBeNull();
    expect(text(container)).not.toContain('am Markt, auf');
  });

  it('Telefonat: drei Fragen, Antworten als Zitat, die Antwort zum Preis steht neben dem Gebot', async () => {
    holder.store = await neuerStore();
    holder.id = praepariert(stand()).id;
    const { container } = render(<Expose />);
    const ap = stand().zeit.apFrei;
    fireEvent.click(screen.getByRole('button', { name: /anrufen ein Aktionspunkt|anrufenein Aktionspunkt/ }));
    expect(stand().zeit.apFrei).toBe(ap - 1);
    expect(document.activeElement?.textContent).toMatch(/^Am Telefon: /);
    const frage = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
    frage(/^Ist am Preis noch etwas zu machen\?/);
    const zitat = /„(.+?)“/.exec(document.activeElement?.textContent ?? '')?.[1] as string;
    expect(zitat.length).toBeGreaterThan(10);
    expect(text(container)).toContain('Noch zwei Fragen.');
    frage(/^Warum wird verkauft\?/);
    frage(/^Was wurde zuletzt gemacht/);
    expect(text(container)).toContain('Aussagen, keine Belege');
    expect(screen.queryByRole('button', { name: /^Wie ist die Gegend/ })).toBeNull();
    // Eine Aussage ist kein Prüfergebnis: Die Tabelle bleibt, wie sie war.
    expect(container.querySelector('[data-merkmal="FEUCHTE"]')?.getAttribute('data-stand')).toBe('unbekannt');
    fireEvent.click(screen.getByRole('button', { name: 'Kauf starten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gebot abgeben' }));
    expect(text(screen.getByRole('dialog'))).toContain(`Am Telefon hieß es zum Preis: „${zitat}“`);
  });

  it('zeigt die wahre Fläche erst nach der Prüfung', async () => {
    holder.store = await neuerStore();
    const a = praepariert(stand());
    holder.id = a.id;
    const wahr = fmtFlaeche(a.wahr.flaecheM2x100);
    const expose = fmtFlaeche(a.expose.flaecheM2x100);

    const { container } = render(<Expose />);
    expect(text(container)).toContain(expose);
    expect(text(container)).not.toContain(wahr);
    expect(text(container)).not.toContain(String(a.wahr.flaecheM2x100));
    const flaeche = container.querySelector('[data-merkmal="WOHNFLAECHE"]');
    expect(flaeche?.getAttribute('data-stand')).toBe('angabe');
    expect(container.querySelector('[data-merkmal="FEUCHTE"]')?.getAttribute('data-stand')).toBe('unbekannt');

    // Unterlagen anfordern: Dialog mit Folgenvorschau, dann buchen.
    const knopf = screen.getByRole('button', { name: /Unterlagen anfordern/ });
    fireEvent.click(knopf);
    const dialog = screen.getByRole('dialog');
    // Entscheidungsdialog O-04: der angeklickte Schritt ist gewählt, Kosten, Zeit und Vorher und Nachher stehen da.
    expect((within(dialog).getByRole('radio', { name: /^Unterlagen/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(text(dialog)).toContain('Einmalig:');
    expect(text(dialog)).toContain('Zeit: fertig');
    expect(text(dialog)).toContain('Ohne Entscheidung:');
    const vorher = stand().konten.giroCent;
    // Über einen Makler kosten die Unterlagen nichts, sonst die Gebühren.
    const ueberMakler = a.kanal === 'MAKLER';
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: ueberMakler ? /^Unterlagen anfordern, kostenlos über den Makler/ : /^Unterlagen anfordern für /,
      }),
    );
    if (ueberMakler) expect(stand().konten.giroCent).toBe(vorher);
    else expect(stand().konten.giroCent).toBeLessThan(vorher);
    expect(screen.getByRole('status').textContent).toContain('Unterlagen angefordert');
    expect(text(container)).not.toContain(wahr);

    // Ergebnis kommt mit den nächsten Monaten.
    for (let i = 0; i < 3; i++) (holder.store as SpielStore).weiter({ typ: 'MONAT' });
    cleanup();
    const neu = render(<Expose />);
    expect(neu.container.querySelector('[data-merkmal="WOHNFLAECHE"]')?.getAttribute('data-stand')).toBe(
      'geprueft',
    );
    expect(text(neu.container)).toContain(`laut Aufmaß ${wahr} statt ${expose} im Exposé`);
  });

  it('Dialog: „Abbrechen“ schließt und bucht nichts', async () => {
    holder.store = await neuerStore();
    holder.id = praepariert(stand()).id;
    render(<Expose />);
    const vorher = stand().konten.giroCent;
    fireEvent.click(screen.getByRole('button', { name: /Besichtigung buchen/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abbrechen' }));
    expect(stand().konten.giroCent).toBe(vorher);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('unbekanntes Angebot ergibt einen Leerzustand', async () => {
    holder.store = await neuerStore();
    holder.id = 'gibt-es-nicht';
    render(<Expose />);
    expect(screen.getByText('Dieses Angebot gibt es nicht')).toBeTruthy();
  });
});
