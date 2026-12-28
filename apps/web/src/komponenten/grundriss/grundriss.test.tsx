// @vitest-environment jsdom
import { hausAufteilung, hausBild, objektBild } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { befunde } from './befunde.ts';
import { aufBlatt, lichtflecken, sonnenstand, sonnigeRaeume } from './sonne.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, params }: { children: ReactNode; params?: { id?: string } }) => (
    <a href={`#/lektion/${params?.id ?? ''}`}>{children}</a>
  ),
}));
const { GrundrissBereich, HausBereich } = await import('./GrundrissBereich.tsx');

afterEach(cleanup);

const bild = (k: number, flaecheM2x100 = 6_800, baujahr = 1965) =>
  objektBild({ seed: 'web', id: `A-R01-${k}-1`, bremen: true, flaecheM2x100, baujahr });
const rund = (p: readonly number[]) => p.map((x) => Math.round(x) + 0);

describe('Sonne', () => {
  it('steht zur Tagundnachtgleiche mittags im Süden auf 38 Grad, morgens im Osten, nachmittags im Westen', () => {
    const mittag = sonnenstand(12);
    expect(mittag.azimut).toBeCloseTo(180, 5);
    expect(mittag.hoehe).toBeCloseTo(38, 5);
    expect(sonnenstand(6).azimut).toBeCloseTo(90, 5);
    expect(sonnenstand(18).azimut).toBeCloseTo(270, 5);
  });

  it('liegt auf dem Blatt richtig: Straße im Süden heißt Süden unten und Osten rechts', () => {
    expect(rund(aufBlatt(180, 4))).toEqual([0, 1]);
    expect(rund(aufBlatt(90, 4))).toEqual([1, 0]);
    expect(rund(aufBlatt(0, 0))).toEqual([0, 1]);
  });

  it('mittags kommt kein Licht durch Fenster nach Norden', () => {
    for (let k = 0; k < 20; k++) {
      const g = { ...bild(k).grundriss, strasse: 0 as const };
      const nord = new Set(g.fenster.filter((f) => f.seite === 'STRASSE').map((f) => f.raum));
      const sued = new Set(g.fenster.filter((f) => f.seite !== 'STRASSE').map((f) => f.raum));
      for (const l of lichtflecken(g, sonnenstand(12)))
        expect(nord.has(l.raum) && !sued.has(l.raum)).toBe(false);
    }
  });
});

describe('Sonnige Räume', () => {
  const g = (b: number, x: number) => ({
    strasse: 4 as const,
    raeume: [{ id: 'z', art: 'ZIMMER' as const, x: 0, y: 0, b, t: 400 }],
    fenster: [
      {
        raum: 'z',
        seite: 'STRASSE' as const,
        art: 'FENSTER' as const,
        lage: 'W' as const,
        x,
        y: 400,
        b: 100,
        t: 30,
      },
    ],
  });

  it('mittags fällt Licht auf den Boden, bei flacher Sonne im schmalen Zimmer nur auf die Wand', () => {
    expect(sonnigeRaeume(g(200, 50), sonnenstand(12)).map((r) => r.id)).toEqual(['z']);
    // 16 Uhr: Die Sonne steht im Westen (links) und wirft den Fleck mehr als zwei Meter nach rechts.
    expect(lichtflecken(g(200, 50), sonnenstand(16)).length).toBe(1);
    expect(sonnigeRaeume(g(200, 50), sonnenstand(16))).toEqual([]);
    expect(sonnigeRaeume(g(700, 50), sonnenstand(16)).map((r) => r.id)).toEqual(['z']);
  });
});

describe('Befunde zum Schnitt', () => {
  it('jeder Satz ist vollständig, ohne Gedankenstrich, und steht nur auf einer Seite', () => {
    for (const baujahr of [1905, 1965, 1990, 2012])
      for (const f of [2_600, 4_800, 7_400, 12_000])
        for (let k = 0; k < 4; k++) {
          const b = bild(k, f, baujahr);
          const { dafuer, dagegen } = befunde(b.grundriss, b.schnitt);
          for (const z of [...dafuer, ...dagegen]) {
            expect(z.text).toMatch(/\.$/);
            expect(z.text).not.toMatch(/undefined|NaN|[–—·]/);
            if (z.raum) expect(b.grundriss.raeume.some((r) => r.id === z.raum)).toBe(true);
          }
          const codes = [...dafuer, ...dagegen].map((z) => z.code);
          expect(new Set(codes).size).toBe(codes.length);
          // „Üblich sind 10 bis 15 %“ und zugleich ein Nachteil: das wäre ein Widerspruch.
          for (const z of dagegen.filter((x) => x.code === 'FLUR'))
            expect(Number(/(\d+)/.exec(z.text)?.[1])).toBeGreaterThanOrEqual(15);
        }
  });
});

describe('Seite der Befunde', () => {
  it('folgt aus dem Satz: Durchgang spricht nie dafür, ein Fenster im Bad nie dagegen', () => {
    let durchgang = 0;
    let badfenster = 0;
    for (const baujahr of [1896, 1904, 1925, 1965])
      for (let k = 0; k < 60; k++) {
        const b = bild(k, 4_500 + (k % 12) * 500, baujahr);
        const { dafuer, dagegen } = befunde(b.grundriss, b.schnitt);
        expect(dafuer.filter((z) => /nur durch|kein Fenster|keinen Balkon/.test(z.text))).toEqual([]);
        expect(dagegen.filter((z) => /hat ein Fenster|eigene Tür/.test(z.text))).toEqual([]);
        expect(dagegen.filter((z) => /Küche kommst du nur durch (das Wohn|die Wohn)/.test(z.text))).toEqual(
          [],
        );
        durchgang += dagegen.filter((z) => z.text.includes('nur durch')).length;
        badfenster += dafuer.filter((z) => z.text.includes('Bad hat ein Fenster')).length;
      }
    expect(durchgang).toBeGreaterThan(0);
    expect(badfenster).toBeGreaterThan(0);
    // 240 Pläne brauchen allein rund drei Sekunden, unter Last mehr als die üblichen fünf.
  }, 20_000);
});

describe('Bereich Grundriss', () => {
  it('zeigt Plan und Lageplan mit Namen und schaltet die Uhrzeit um', () => {
    render(<GrundrissBereich bild={bild(1)} bewohnt erklaeren />);
    expect(screen.getByRole('heading', { level: 2, name: 'Grundriss' })).toBeTruthy();
    expect(screen.getByRole('img', { name: /^Grundriss\. Wohnen/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Lageplan/ })).toBeTruthy();
    const frueh = screen.getByRole('button', { name: '8 Uhr' });
    expect(frueh.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(frueh);
    expect(frueh.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/^Um 8.Uhr (scheint|streift)/)).toBeTruthy();
  });
});

describe('Leere Wohnung', () => {
  it('zeigt nur Festes, keinen Satz zu Möbeln, und nennt eine fehlende Küche', () => {
    const { container, rerender } = render(<GrundrissBereich bild={bild(1)} bewohnt erklaeren={false} />);
    const zahl = () => container.querySelector('.moebelgruppe')?.childElementCount ?? 0;
    const moebliert = zahl();
    expect(screen.queryByText(/Möbel sind|\d Zimmer/)).toBeNull();
    expect(screen.queryByText(/ohne Küche/)).toBeNull();
    rerender(
      <GrundrissBereich bild={{ ...bild(1), einbaukueche: false }} bewohnt={false} erklaeren={false} />,
    );
    expect(screen.getByText(/OG.*ohne Küche|EG, ohne Küche/)).toBeTruthy();
    expect(zahl()).toBeGreaterThan(0);
    expect(zahl()).toBeLessThan(moebliert);
  });
});

describe('Bereich Haus', () => {
  it('zeigt jede Einheit als Knopf, beginnt mit der leeren und wechselt den Grundriss', () => {
    const haus = hausBild({
      seed: 'web',
      id: 'A-R01-9-1',
      bremen: true,
      baujahr: 1965,
      flaechenM2x100: hausAufteilung(5).map((l) => (l.stapel === 0 ? 6_100 : 7_900)),
    });
    render(<HausBereich bild={haus} bewohnt={(nr) => nr !== 3} erklaeren={false} />);
    expect(screen.getAllByRole('button', { name: /^Wohnung \d/ }).length).toBe(5);
    const leer = screen.getByRole('button', { name: /^Wohnung 3, 1.\sOG rechts, leer$/ });
    expect(leer.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/^Wohnung 3, 1.\sOG rechts$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Wohnung 1, EG links, vermietet' }));
    expect(screen.getByText('Wohnung 1, EG links')).toBeTruthy();
    expect(screen.getByText(/Keller- und Fahrradräume/)).toBeTruthy();
  });
});
