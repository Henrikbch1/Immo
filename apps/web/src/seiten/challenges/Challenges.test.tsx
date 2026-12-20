// @vitest-environment jsdom
import { CHALLENGES, challengeSpiel, spieleMusterloesung } from '@immo/content';
import type { Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { challengeSpeicher, meldeAusgangImGeraet } from '../../challenge/fortschritt.ts';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { challengeListe, vergleich } from './ansicht.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null, navigiert: [] as unknown[] }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => (
    <a href={params ? to.replace('$id', params.id ?? '').replace('$spielId', params.spielId ?? '') : to}>
      {children}
    </a>
  ),
  useNavigate: () => (a: unknown) => {
    holder.navigiert.push(a);
    return Promise.resolve();
  },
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

const { Challenges } = await import('./Challenges.tsx');
const { ChallengeStart } = await import('./ChallengeStart.tsx');
const { Vergleich } = await import('./Vergleich.tsx');

const welt = weltDerApp();
const c1 = CHALLENGES.find((c) => c.id === 'C1');
if (!c1) throw new Error('C1');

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

beforeEach(() => {
  challengeSpeicher.vergiss();
  holder.navigiert.length = 0;
});
afterEach(cleanup);

describe('Ansichtsmodell', () => {
  it('Liste: Status als Wort, bestes Raster nur aus den Kategorien der Challenge', () => {
    const z = challengeListe(
      CHALLENGES,
      {
        challenges: { C1: { versuche: 2, erreicht: true, raster: { FINANZIERUNG: 'GUT', STREUUNG: 'GUT' } } },
      },
      'C2',
    );
    expect(z.map((x) => x.status)).toEqual(['erreicht', 'laeuft', 'offen', 'offen', 'offen']);
    expect(z[0]?.raster.map((r) => r.id)).toEqual(['FINANZIERUNG']);
  });

  it('Vergleich der Musterlösung mit sich selbst: keine Unterschiede, alle Bedingungen erfüllt', () => {
    const stand = spieleMusterloesung(challengeSpiel(c1, welt, { ironman: false }), welt, c1).stand;
    const v = vergleich(c1, stand, welt);
    expect(v?.status).toBe('ERREICHT');
    expect(v?.kennzahlen.map((k) => k.unterschied)).toEqual(['gleich', 'gleich', 'gleich', 'gleich']);
    expect(v?.raster.every((r) => r.du === r.muster)).toBe(true);
    expect(v?.bedingungen.every((b) => b.erfuellt)).toBe(true);
    expect(v?.entscheidungen.length).toBeGreaterThan(0);
    for (const t of [v?.satz ?? '', ...(v?.kennzahlen.map((k) => k.unterschied) ?? [])])
      expect(t).not.toMatch(/[–—]/);
  });
});

describe('Seiten', () => {
  it('Liste zeigt fünf Challenges mit Aufgabe und Dauer', async () => {
    await storeMit(null);
    render(<Challenges />);
    expect(screen.getByRole('heading', { level: 1, name: 'Challenges' })).toBeTruthy();
    expect(screen.getAllByText('Noch nicht gespielt')).toHaveLength(5);
    expect(screen.getByText(c1.aufgabe)).toBeTruthy();
  });

  it('Start mit Ironman: Spiel ersetzt, Ironman im Stand, Versuch gezählt', async () => {
    const store = await storeMit(null);
    render(<ChallengeStart challengeId="C1" />);
    expect(screen.getByText('Daran erkennst du den Abschluss')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Ironman/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Challenge beginnen' }));
    expect(store.get().stand?.meta.challenge?.ironman).toBe(true);
    expect(store.rueckgaengig()).toBe(false);
    expect(challengeSpeicher.lese().challenges.C1?.versuche).toBe(1);
    expect(holder.navigiert).toHaveLength(1);
  });

  it('Ironman ist gesperrt, wo die Challenge ihn nicht zulässt', async () => {
    await storeMit(null);
    render(<ChallengeStart challengeId="C5" />);
    expect((screen.getByRole('radio', { name: /Ironman/ }) as HTMLInputElement).disabled).toBe(true);
  });

  it('Vergleich nach der Musterlösung: Tabellen', async () => {
    const stand = spieleMusterloesung(challengeSpiel(c1, welt, { ironman: false }), welt, c1).stand;
    await storeMit(stand);
    render(<Vergleich challengeId="C1" />);
    expect(screen.getByRole('status').textContent).toContain('Aufgabe erreicht');
    expect(screen.getAllByRole('table')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Wiederholen' })).toBeTruthy();
  });

  it('das Ende wird im Gerät gemeldet, ohne dass du den Vergleich öffnest; ein festgehaltener Ausgang nur einmal', () => {
    const start = challengeSpiel(c1, welt, { ironman: false });
    meldeAusgangImGeraet(start, welt);
    expect(challengeSpeicher.lese().challenges.C1).toBeUndefined();
    const stand = spieleMusterloesung(start, welt, c1).stand;
    meldeAusgangImGeraet(stand, welt);
    expect(challengeSpeicher.lese().challenges.C1?.erreicht).toBe(true);
    const lauf = stand.meta.challenge;
    if (!lauf) throw new Error('kein Lauf');
    const fest: Spielstand = {
      ...stand,
      meta: {
        ...stand.meta,
        challenge: { ...lauf, ausgang: { status: 'ERREICHT', monat: stand.uhr.monat } },
      },
    };
    challengeSpeicher.vergiss();
    meldeAusgangImGeraet(fest, welt);
    expect(challengeSpeicher.lese().challenges.C1?.erreicht).toBe(true);
    challengeSpeicher.vergiss();
    meldeAusgangImGeraet(fest, welt);
    expect(challengeSpeicher.lese().challenges.C1).toBeUndefined();
  });

  it('Vergleich ohne laufende Challenge: Hinweis mit Weg zum Start', async () => {
    await storeMit(null);
    render(<Vergleich challengeId="C1" />);
    expect(screen.getByText(/läuft diese Challenge nicht/)).toBeTruthy();
  });
});
