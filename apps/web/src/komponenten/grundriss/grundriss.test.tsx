// @vitest-environment jsdom
import { objektBild } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { befunde } from './befunde.ts';
import { GrundrissBereich } from './GrundrissBereich.tsx';
import { aufBlatt, lichtflecken, sonnenstand, sonnigeRaeume } from './sonne.ts';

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
        }
  });
});

describe('Bereich Grundriss', () => {
  it('zeigt Plan und Lageplan mit Namen und schaltet die Uhrzeit um', () => {
    render(<GrundrissBereich bild={bild(1)} erklaeren />);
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
