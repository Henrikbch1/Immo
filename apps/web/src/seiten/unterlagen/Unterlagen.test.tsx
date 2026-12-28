// @vitest-environment jsdom
/** Seite Unterlagen (Z25 T7): lesen, anstreichen, abschließen, Auflösung. */
import type { DokumentArt, Spielstand } from '@immo/sim-core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { stapel } from '../../../../../packages/sim-core/src/dokumente/stapel.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  id: '',
  suche: {} as { dokument?: string },
  neu: null as (() => void) | null,
}));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ angebotId: holder.id }),
  useNavigate: () => (o: { search: { dokument?: string } }) => {
    holder.suche = o.search;
    holder.neu?.();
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
  const { useCallback } = await import('react');
  return {
    useBefehl: () =>
      useCallback((daten: Parameters<SpielStore['fuehreAus']>[0]) => {
        const fehler = (holder.store as SpielStore).fuehreAus(daten);
        return fehler ? { ok: false as const, fehler } : { ok: true as const };
      }, []),
  };
});

const { Unterlagen } = await import('./Unterlagen.tsx');
const { useState } = await import('react');

function Seite() {
  const [, setN] = useState(0);
  holder.neu = () => setN((n) => n + 1);
  return <Unterlagen suche={holder.suche} />;
}

const normal = (t: string | null | undefined) => (t ?? '').replace(/[\u00a0\u202f]/g, ' ');
const stand = (): Spielstand => (holder.store as SpielStore).get().stand as Spielstand;
const papiere = () =>
  stapel(
    stand().angebote[holder.id] as Spielstand['angebote'][string],
    stand().meta.seed,
    stand().wissen[holder.id]?.dokumente?.geliefert as never,
    false,
  );
const URTEILE =
  /Wichtig\.|Harmlos\.|Gut zu wissen\.|Stimmt mit dem Exposé|Passt zu deiner Rechnung|In Ordnung\./;

beforeAll(() => {
  window.scrollTo = () => {};
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  holder.suche = {};
});

/** Spiel mit gelieferten Unterlagen zu einem Angebot mit passendem Inhalt. */
async function mitStapel(opt: {
  art: 'ETW' | 'MFH';
  stufe?: 1 | 2;
  mangel?: 'SONDERUMLAGE';
}): Promise<SpielStore> {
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
  holder.store = store;
  if (opt.stufe) store.fuehreAus({ typ: 'hilfestufeSetzen', stufe: opt.stufe });
  const ids = Object.values(stand().angebote)
    .filter((a) => a.objektart === opt.art && a.status === 'AKTIV')
    .filter((a) => !opt.mangel || a.wahr.maengel.some((m) => m.code === opt.mangel))
    .map((a) => a.id)
    .filter((id) => store.fuehreAus({ typ: 'unterlagenAnfordern', angebotId: id }) === null);
  for (let i = 0; i < 4; i++) {
    const da = ids.find((id) => stand().wissen[id]?.dokumente?.offen);
    if (da) {
      holder.id = da;
      return store;
    }
    store.weiter({ typ: 'MONAT' });
  }
  throw new Error('keine Lieferung');
}

const knopf = (name: RegExp) => screen.getByRole('button', { name });
const klick = (name: RegExp) => act(() => void fireEvent.click(knopf(name)));

describe('Unterlagen lesen', () => {
  it('ohne Lieferung steht da, wo du sie bekommst', async () => {
    await mitStapel({ art: 'ETW' });
    holder.id = Object.keys(stand().angebote).find((id) => !stand().wissen[id]?.dokumente) as string;
    render(<Seite />);
    expect(screen.getByText('Hier liegen keine Unterlagen')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zum Exposé' })).toBeTruthy();
  });

  it('Stapel, Blatt, Anstrich, Abschluss: Vorher steht kein Urteil da, danach an jedem Anstrich eines', async () => {
    await mitStapel({ art: 'ETW', mangel: 'SONDERUMLAGE' });
    const { container } = render(<Seite />);
    expect(normal(container.textContent)).toContain(`0 von ${papiere().length} Dokumenten geöffnet`);
    // Vom ungeöffneten Dokument steht nur der Name da.
    expect(container.querySelectorAll('[data-stelle]')).toHaveLength(0);

    klick(/^Protokoll der Eigentümerversammlung/);
    expect(document.activeElement?.textContent).toBe('Protokoll der Eigentümerversammlung');
    const protokoll = papiere().find((d) => d.art === 'PROTOKOLL');
    const nr = (protokoll?.stellen.findIndex((s) => s.id === 'PROTOKOLL.MASSNAHME') ?? 0) + 1;
    const name = `Tagesordnungspunkt ${nr}, Erhaltung des Gebäudes`;
    const an = knopf(new RegExp(`^${name}: Anstreichen$`));
    an.focus();
    act(() => void fireEvent.click(an));
    // Der Knopf bleibt derselbe, der Fokus also auf der Stelle.
    expect(document.activeElement).toBe(knopf(new RegExp(`^${name}: Anstrich entfernen$`)));
    expect(screen.getByRole('status').textContent).toBe(`${name}: angestrichen.`);
    const stelle = container.querySelector('[data-stelle="PROTOKOLL.MASSNAHME"]') as HTMLElement;
    expect(stelle.textContent).toContain('angestrichen');
    expect(stelle.querySelector('svg')).toBeTruthy();
    expect(container.textContent).not.toMatch(URTEILE);
    expect(container.innerHTML).not.toMatch(/WICHTIG|HARMLOS|GUT_ZU_WISSEN|STIMMT/);

    klick(/^Stapel abschließen$/);
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Grundbuch und Baulasten');
    expect(normal(dialog.textContent)).toContain('Dein Anstrich kommt in deine Akte');
    act(() => void fireEvent.click(within(dialog).getByRole('button', { name: 'Stapel abschließen' })));
    expect(screen.getByRole('heading', { name: 'Was deine Anstriche wert sind' })).toBeTruthy();
    const text = normal(container.textContent);
    expect(text).toContain('Du hast eine Stelle angestrichen, sie war wichtig.');
    expect(text).toContain(`Protokoll, ${name}`);
    expect(text).toContain('Mögliche Sonderumlage für dich');
    // Standard: Überlesenes erst nach dem Kauf (Q27).
    expect(text).toContain('siehst du hier nach dem Kauf oder wenn das Angebot weg ist');
    expect(text).not.toContain('und nicht angestrichen');
    expect(stand().wissen[holder.id]?.befunde.SONDERUMLAGE).toBeGreaterThan(0);
  });

  it('Rechnung im Protokoll geht auf den Cent auf', async () => {
    await mitStapel({ art: 'ETW', mangel: 'SONDERUMLAGE' });
    const s = holder.store as SpielStore;
    s.fuehreAus({ typ: 'dokumentLesen', angebotId: holder.id, art: 'PROTOKOLL' });
    s.fuehreAus({
      typ: 'dokumentAnstreichen',
      angebotId: holder.id,
      stelle: 'PROTOKOLL.MASSNAHME',
      an: true,
    });
    s.fuehreAus({ typ: 'dokumenteAbschliessen', angebotId: holder.id });
    const { container } = render(<Seite />);
    const cent = [...container.querySelectorAll('dl dd')].map((x) =>
      Number(
        normal(x.textContent)
          .replace(/[^\d,−]/g, '')
          .replace('−', '-')
          .replace(/^(-?\d+)$/, '$1,00')
          .replace(',', ''),
      ),
    );
    expect(cent).toHaveLength(4);
    const [, anteil = 0, deckt = 0, umlage = 0] = cent;
    expect(anteil + deckt).toBe(umlage);
    expect(anteil).toBe(stand().wissen[holder.id]?.befunde.SONDERUMLAGE);
  });

  it('Lernmodus: nennt die Zahl der wichtigen Stellen und zeigt Überlesenes sofort', async () => {
    await mitStapel({ art: 'ETW', mangel: 'SONDERUMLAGE', stufe: 1 });
    const { container } = render(<Seite />);
    klick(/^Protokoll der Eigentümerversammlung/);
    expect(container.textContent).toContain('Eine Stelle in diesem Dokument ist wichtig für deinen Kauf.');
    klick(/^Stapel abschließen$/);
    act(
      () =>
        void fireEvent.click(
          within(screen.getByRole('dialog')).getByRole('button', { name: 'Stapel abschließen' }),
        ),
    );
    expect(screen.getByRole('heading', { name: 'Überlesen' })).toBeTruthy();
    expect(container.textContent).toContain('Wichtig, und nicht angestrichen.');
    expect(container.querySelector('[data-stelle="PROTOKOLL.MASSNAHME"]')).toBeTruthy();
  });

  it('jedes Dokument lässt sich nacheinander öffnen, ohne offene Platzhalter und verbotene Zeichen', async () => {
    for (const art of ['ETW', 'MFH'] as const) {
      await mitStapel({ art });
      const { container, unmount } = render(<Seite />);
      const alle = papiere().map((d) => d.art);
      act(
        () =>
          void fireEvent.click(document.getElementById(`dokument-${alle[0]?.toLowerCase()}`) as HTMLElement),
      );
      const gesehen: (DokumentArt | undefined)[] = [];
      for (let i = 0; i < alle.length; i++) {
        gesehen.push(alle.find((a) => a.toLowerCase() === holder.suche.dokument));
        expect(container.textContent).not.toMatch(/[{}]|[–—]| · |undefined|NaN/);
        if (i < alle.length - 1) klick(/^Nächstes Dokument$/);
      }
      expect(gesehen).toEqual(alle);
      expect(normal(container.textContent)).toContain(
        `${alle.length} von ${alle.length} Dokumenten geöffnet`,
      );
      unmount();
      holder.suche = {};
    }
  });

  it('ein Dokument aus der Adresse öffnet sich nicht von selbst', async () => {
    await mitStapel({ art: 'ETW' });
    holder.suche = { dokument: 'protokoll' };
    const { container } = render(<Seite />);
    expect(container.querySelectorAll('[data-stelle]')).toHaveLength(0);
    expect(stand().wissen[holder.id]?.dokumente?.gelesen).toEqual([]);
  });
});
