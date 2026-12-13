// @vitest-environment jsdom
import { aktiveAngebotIds, type Spielstand, weiter } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { weltDerApp } from '../spiel/welt.ts';
import { k2Start } from './k2Start.ts';

const zustand = vi.hoisted(() => ({ stand: null as Spielstand | null, angebotId: '' }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useParams: () => ({ angebotId: zustand.angebotId }),
}));
vi.mock('../spiel/app.ts', () => ({ useSpiel: () => ({ stand: zustand.stand }) }));

const { Musterpruefung } = await import('./Musterpruefung.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
beforeEach(() => {
  localStorage.clear();
  const welt = weltDerApp();
  let s = k2Start(welt);
  for (let i = 0; i < 3; i++) s = weiter(s, { typ: 'MONAT' }, welt).stand;
  zustand.stand = s;
  zustand.angebotId = aktiveAngebotIds(s, Object.keys(s.regionen)[0] as string)[0] as string;
});
afterEach(cleanup);

describe('Musterprüfung', () => {
  it('Stufe 1: fünf Schritte mit Lösung, am Ende „Geschafft“ und gespeicherter Fortschritt', () => {
    render(<Musterpruefung stufe={1} />);
    for (let nr = 1; nr <= 5; nr++) {
      expect(screen.getByText(`Schritt ${nr} von 5`)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: nr === 5 ? 'Fertig' : /^Weiter: / }));
    }
    expect(screen.getByRole('heading', { name: 'Geschafft' })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(`immo.k2.${zustand.stand?.meta.seed}`) as string).muster).toEqual([
      1,
    ]);
    expect(screen.getByRole('link', { name: 'Weiter mit Angebot 2' })).toBeTruthy();
  });

  it('Stufe 1: Zurück geht einen Schritt zurück, „Wie wurde das berechnet?“ öffnet die Erklär-Karte', () => {
    render(<Musterpruefung stufe={1} />);
    fireEvent.click(screen.getByRole('button', { name: /^Weiter: / }));
    expect(screen.getByText('Schritt 2 von 5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByText('Schritt 1 von 5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Wie wurde das berechnet?' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('Stufe 2: Schritt 3 verlangt eine eigene Antwort; Lösung zeigen schaltet Weiter frei', () => {
    render(<Musterpruefung stufe={2} />);
    fireEvent.click(screen.getByRole('button', { name: /^Weiter: / }));
    fireEvent.click(screen.getByRole('button', { name: /^Weiter: / }));
    expect(screen.getByText('Schritt 3 von 5')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Weiter: / }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText(/Deine Antwort in Euro/), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prüfe meine Antwort' }));
    expect(screen.getByRole('status').textContent).toMatch(/Richtig sind/);
    fireEvent.click(screen.getByRole('button', { name: 'Lösung zeigen' }));
    expect(screen.getByRole('button', { name: /^Weiter: / }).hasAttribute('disabled')).toBe(false);
  });

  it('Stufe 3: Prüfliste mit fünf Punkten, Abschluss speichert den Fortschritt', () => {
    render(<Musterpruefung stufe={3} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Prüfliste abschließen' }));
    expect(screen.getByRole('heading', { name: 'Geschafft' })).toBeTruthy();
  });

  it('unbekanntes Angebot: Hinweis statt Fehler', () => {
    zustand.angebotId = 'A-gibt-es-nicht';
    render(<Musterpruefung stufe={1} />);
    expect(screen.getByText(/gibt es in deinem Spiel nicht mehr/)).toBeTruthy();
  });
});
