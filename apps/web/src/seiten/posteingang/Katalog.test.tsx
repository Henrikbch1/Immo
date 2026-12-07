// @vitest-environment jsdom
import { type Nachricht, neuesSpiel, plusMonate, type Spielstand } from '@immo/sim-core';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { katalogDerApp } from '../../spiel/ereigniskatalog.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { EREIGNIS_OPTION_TEXTE, EREIGNIS_TEXTE } from '../../texte/ereignisse.ts';
import { WELT } from '../finanzierung/testHilfe.ts';

const holder = vi.hoisted(() => ({
  store: null as SpielStore | null,
  nachrichtId: undefined as string | undefined,
}));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ nachrichtId: holder.nachrichtId }),
  useSearch: () => ({ filter: 'offen' }),
  useNavigate: () => vi.fn(),
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    spielStore: {
      get: () => (holder.store as SpielStore).get(),
      fuehreAus: (d: Parameters<SpielStore['fuehreAus']>[0]) => (holder.store as SpielStore).fuehreAus(d),
    },
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});

const { Posteingang } = await import('./Posteingang.tsx');

afterEach(() => {
  cleanup();
  holder.nachrichtId = undefined;
});

async function startMit(n: (s: Spielstand) => Nachricht): Promise<void> {
  let s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
  const x = n(s);
  s = { ...s, posteingang: { ...s.posteingang, [x.id]: x } };
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand: s }), speichern: async () => {}, loeschen: async () => {} },
    () => s.meta.seed,
  );
  await store.initialisiere();
  holder.store = store;
}

describe('Posteingang zeigt jedes Katalog-Ereignis (Z11 T7)', () => {
  for (const e of katalogDerApp()) {
    it(`${e.id}: Titel, Text, jede Antwort mit Folgenvorschau, kein Knopf „OK“ oder „Ja“`, async () => {
      await startMit((s) => ({
        id: `test-${e.id}`,
        code: 'EREIGNIS',
        monat: s.uhr.monat,
        params: { katalogId: e.id, instanzId: `test-${e.id}` },
        gelesen: false,
        stoppt: true,
        optionen: e.optionen.map((o) => o.id),
        status: 'OFFEN',
        frist: plusMonate(s.uhr.monat, 1 + e.frist.monate),
      }));
      holder.nachrichtId = `test-${e.id}`;
      render(<Posteingang />);
      const artikel = screen.getByRole('article');
      expect(within(artikel).getByRole('heading', { level: 2 }).textContent).toBe(
        EREIGNIS_TEXTE[e.text.titel],
      );
      expect(within(artikel).getByText(EREIGNIS_TEXTE[e.text.koerper] as string)).toBeTruthy();
      if (e.text.lerntext)
        expect(within(artikel).getByText(EREIGNIS_TEXTE[e.text.lerntext] as string)).toBeTruthy();
      expect(within(artikel).getByText(/Standardfolge/)).toBeTruthy();
      for (const o of e.optionen) {
        const beschriftung = EREIGNIS_OPTION_TEXTE[`${e.id}/${o.id}`] as string;
        const bedienelement =
          e.optionen.length === 1
            ? within(artikel).getByRole('button', { name: beschriftung })
            : within(artikel).getByRole('radio', { name: new RegExp(beschriftung) });
        expect(bedienelement, o.id).toBeTruthy();
        // Per Tastatur erreichbar: kein tabindex=-1.
        expect(bedienelement.getAttribute('tabindex')).not.toBe('-1');
        // Folgenvorschau steht neben der Antwort.
        for (const zeile of o.folgenvorschau.erwartung)
          expect(within(artikel).getAllByText(zeile).length).toBeGreaterThan(0);
      }
      for (const b of within(artikel).queryAllByRole('button'))
        expect(b.textContent).not.toMatch(/^(OK|Ja|Nein)$/);
    });
  }
});
