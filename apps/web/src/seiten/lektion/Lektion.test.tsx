// @vitest-environment jsdom
import { LEKTIONEN } from '@immo/content';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lektionSpeicher } from '../../lektion/fortschritt.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => (
    <a href={params ? to.replace('$id', params.id ?? '') : to}>{children}</a>
  ),
  useNavigate: () => () => Promise.resolve(),
}));
vi.mock('../../spiel/app.ts', () => ({ useSpiel: () => ({ stand: null }) }));

const { Lektion } = await import('./Lektion.tsx');
const { Akademie } = await import('../akademie/Akademie.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
beforeEach(() => lektionSpeicher.vergiss());
afterEach(cleanup);

describe('S-35 Lektion (Z20 T3)', () => {
  it('führt Schritt für Schritt bis zur Abschlussfrage und speichert den Fortschritt', () => {
    render(<Lektion id="l01" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Erst rechnen, dann anrufen' })).toBeTruthy();
    expect(screen.getByText(/Lektion 1 von 23/)).toBeTruthy();
    const l = LEKTIONEN[0];
    for (let i = 1; i < (l?.schritte.length ?? 0); i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
      // Fokus springt auf die Überschrift des neuen Schritts (AK-S35-1, ohne Maus nutzbar).
      expect(document.activeElement?.textContent).toMatch(new RegExp(`^Schritt ${i + 1} von`));
    }
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Kaufnebenkosten, Hausgeld und Bankrate/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Antwort prüfen' }));
    expect(screen.getByText('Richtig.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lektion abschließen' }));
    expect(screen.getByRole('heading', { name: 'Lektion abgeschlossen' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Nächste Lektion/ }).getAttribute('href')).toBe('/lektion/l02');
    expect(lektionSpeicher.lese().lektionen.l01).toEqual({ abgeschlossen: true, ersteAntwortRichtig: true });
  });

  it('der Regler rechnet die Bierdeckelrechnung neu', () => {
    render(<Lektion id="l01" />);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    const regler = screen.getByRole('slider');
    fireEvent.change(regler, { target: { value: '150000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getAllByRole('button', { name: /^Bruttomietrendite: 6/ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /^Kaufpreisfaktor: 16,7/ })).toHaveLength(2);
  });

  it('ohne Spiel gibt es den Hinweis statt „Mit meinen Zahlen rechnen“', () => {
    render(<Lektion id="l05" />);
    expect(screen.queryByRole('button', { name: 'Mit meinen Zahlen rechnen' })).toBeNull();
    expect(screen.getByText(/Mit einem laufenden Spiel/)).toBeTruthy();
  });

  it('Lektion ohne Wohnung nennt ihre echten Beispielwerte und bietet keine eigenen Zahlen an', () => {
    render(<Lektion id="l23" />);
    expect(screen.getByText(/30\.000\s€ Überschuss und 60\.000\s€ übriges Einkommen/)).toBeTruthy();
    expect(screen.queryByText(/in Bremen/)).toBeNull();
    expect(screen.queryByText(/Mit einem laufenden Spiel/)).toBeNull();
  });

  it('unbekannte Lektion: Hinweis mit Weg zur Akademie', () => {
    render(<Lektion id="l99" />);
    expect(screen.getByRole('heading', { name: 'Diese Lektion gibt es nicht' })).toBeTruthy();
  });
});

describe('Akademie (Z20)', () => {
  it('listet alle 23 Lektionen mit Status als Wort', () => {
    lektionSpeicher.schreibe({ lektionen: { l02: { abgeschlossen: true, ersteAntwortRichtig: false } } });
    render(<Akademie />);
    const liste = screen.getByRole('heading', { name: 'Mikro-Lektionen' }).parentElement as HTMLElement;
    expect(liste.querySelectorAll('ol > li')).toHaveLength(23);
    expect(screen.getByText(/Abgeschlossen: 1 von 23/)).toBeTruthy();
    expect(screen.getAllByText('abgeschlossen')).toHaveLength(1);
    expect(screen.getAllByText('offen')).toHaveLength(22);
    expect(screen.getByText(/23 Kernlektionen/)).toBeTruthy();
  });
});
