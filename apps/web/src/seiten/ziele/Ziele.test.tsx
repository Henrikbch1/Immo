// @vitest-environment jsdom
import { GLOSSAR, KAPITEL, kapitelSpiel, LEKTIONEN, spieleMusterloesung, ZIEL_VORLAGEN } from '@immo/content';
import { MEILENSTEIN_IDS, type MonthIndex, type Spielstand } from '@immo/sim-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { meilensteinZeilen, statistiken, zielAusVorlage, zielZeilen } from './ansicht.ts';
import { MEILENSTEIN_TEXT } from './texte.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    get spielStore() {
      return holder.store;
    },
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});
const { Ziele } = await import('./Ziele.tsx');

const welt = weltDerApp();
const k2 = KAPITEL.find((k) => k.id === 'K2');
if (!k2) throw new Error('K2');
const gekauft = spieleMusterloesung(kapitelSpiel(k2, welt, 'ff'), welt, k2).stand;

async function storeMit(stand: Spielstand | null): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    {
      laden: async () => (stand ? { ok: true, stand } : { ok: false, grund: 'leer' }),
      speichern: async () => {},
      loeschen: async () => {},
    } as never,
    () => '00112233445566778899aabbccddeeff',
  );
  await store.initialisiere();
  holder.store = store;
  return store;
}
afterEach(cleanup);

describe('Ansichtsmodell S-37', () => {
  it('jede Statistik hat einen Satz (AK-S37-1), ohne Gedankenstrich', () => {
    for (const st of statistiken(gekauft, welt)) {
      expect(st.satz.length).toBeGreaterThan(20);
      expect(`${st.titel} ${st.wert} ${st.satz}`).not.toMatch(/[–—]| · /);
    }
  });

  it('Meilensteine: alle mit Text, Wissen verlinkt auf vorhandene Begriffe und Lektionen', () => {
    const begriffe = new Set(GLOSSAR.map((b) => b.id));
    const lektionen = new Set(LEKTIONEN.map((l) => l.id));
    for (const id of MEILENSTEIN_IDS) {
      const t = MEILENSTEIN_TEXT[id];
      if (t.begriff) expect(begriffe.has(t.begriff)).toBe(true);
      if (t.lektion) expect(lektionen.has(t.lektion)).toBe(true);
    }
    const m = meilensteinZeilen(gekauft);
    expect(m).toHaveLength(MEILENSTEIN_IDS.length);
    for (const x of m) if (x.erreichtText) expect(x.erreichtText).toMatch(/^erreicht im /);
    expect(m.find((x) => x.id === 'M14')?.erreichtText).toBeNull();
  });

  it('Ziel aus Vorlage: Datum in Jahren ab heute, Fortschritt aus dem Kern', async () => {
    const v = ZIEL_VORLAGEN.find((x) => x.art === 'NETTOVERMOEGEN');
    if (!v) throw new Error('Vorlage');
    const b = zielAusVorlage(v, gekauft.uhr.monat);
    expect(b.bis).toBe(gekauft.uhr.monat + (v.jahre ?? 0) * 12);
    const store = await storeMit(gekauft);
    expect(store.fuehreAus(b)).toBeNull();
    const [z] = zielZeilen(store.get().stand as Spielstand, welt, null);
    expect(z?.zustand).toBe('offen');
    expect(z?.mitPrognose).toBe(true);
    expect(z?.anteilBp).toBeGreaterThan(0);
  });
});

describe('Seite S-37', () => {
  it('Ziel anlegen, Prognose rechnen, aufgeben', async () => {
    const store = await storeMit(gekauft);
    render(<Ziele />);
    expect(screen.getByText('Noch kein Ziel.', { exact: false })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Ziel anlegen' })[1] as HTMLElement);
    expect(store.get().stand?.wertung?.ziele).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Prognose rechnen' }));
    expect(screen.getByText(/Marktpfaden bei /)).toBeTruthy();
    // Nach „Weiter“ gilt die Prognose nicht mehr; sie lässt sich für den neuen Monat neu rechnen.
    const s = store.get().stand as Spielstand;
    act(() => {
      store.ersetzeSpiel({ ...s, uhr: { ...s.uhr, monat: (s.uhr.monat + 1) as MonthIndex } }, null, []);
    });
    expect(screen.queryByText(/Marktpfaden bei /)).toBeNull();
    expect(screen.getByRole('button', { name: 'Prognose rechnen' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ziel aufgeben' }));
    expect(screen.getByText('Noch kein Ziel.', { exact: false })).toBeTruthy();
    expect(screen.getAllByText(/Was folgt daraus\?/)).toHaveLength(4);
  });

  it('ein vorbeigegangenes Zieldatum lässt sich verschieben', async () => {
    const v = ZIEL_VORLAGEN.find((x) => x.art === 'NETTOVERMOEGEN');
    if (!v) throw new Error('Vorlage');
    const s0 = gekauft;
    const z = {
      id: 'Z1',
      art: v.art,
      wert: v.wertCent ?? 1,
      bis: s0.uhr.monat - 1,
      gesetzt: s0.uhr.monat - 13,
    };
    const store = await storeMit({ ...s0, wertung: { meilensteine: {}, ziele: [z as never] } });
    render(<Ziele />);
    expect(screen.getByText('Datum vorbei')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ein Jahr mehr Zeit' }));
    expect(store.get().stand?.wertung?.ziele?.[0]?.bis).toBe(s0.uhr.monat + 12);
    expect(screen.queryByText('Datum vorbei')).toBeNull();
  });
});
