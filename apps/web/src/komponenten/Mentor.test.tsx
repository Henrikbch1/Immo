// @vitest-environment jsdom
import { monthIndex, plusMonate } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mentorSpeicher } from '../mentor/verlauf.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => () => Promise.resolve(),
}));

const { MentorKarte } = await import('./MentorKarte.tsx');
const { MentorPanel } = await import('./MentorPanel.tsx');

// Je Test ein eigener Monat: Ausführlich steht ein Hinweis nur beim ersten Mal im Monat.
let MONAT = monthIndex(2026, 3);
beforeEach(() => {
  mentorSpeicher.vergiss();
  MONAT = plusMonate(MONAT, 1);
});
afterEach(cleanup);

describe('MentorKarte (O-03, Z20 T7)', () => {
  it('hat die drei Knöpfe und ist eine Region ohne Fokusraub (AK-O03-2)', () => {
    const vorher = document.activeElement;
    render(
      <MentorKarte
        hinweis={{ thema: 'FRUEHWARNUNG', reaktion: 'HINWEIS' }}
        fakt="Krisenstufe: Frühwarnung oder höher."
        monat={MONAT}
      />,
    );
    expect(screen.getByRole('region', { name: 'Frühwarnung bei der Liquidität' })).toBeTruthy();
    for (const n of ['Warum zeigst du mir das?', 'Später', 'Nicht mehr zu diesem Thema'])
      expect(screen.getByRole('button', { name: n })).toBeTruthy();
    expect(document.activeElement).toBe(vorher);
    expect(screen.getByText(/^Hinweis vom Mentor: Frühwarnung/)).toBeTruthy();
  });

  it('„Warum“ klappt den Auslöser auf, „Später“ setzt das Thema bis Monatsende aus', () => {
    render(
      <MentorKarte hinweis={{ thema: 'FRUEHWARNUNG', reaktion: 'HINWEIS' }} fakt={null} monat={MONAT} />,
    );
    const warum = screen.getByRole('button', { name: 'Warum zeigst du mir das?' });
    fireEvent.click(warum);
    expect(warum.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/Krisenstufe steht auf Frühwarnung/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Später' }));
    expect(mentorSpeicher.lese().spaeter.FRUEHWARNUNG).toBe(MONAT);
  });

  it('„Nicht mehr zu diesem Thema“ blendet aus und lässt sich rückgängig machen', () => {
    render(
      <MentorKarte
        hinweis={{ thema: 'KAUF_OHNE_RESERVE', reaktion: 'HINWEIS_PRUEFFRAGEN' }}
        fakt={null}
        monat={MONAT}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Fragen zum Prüfen' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Nicht mehr zu diesem Thema' }));
    expect(mentorSpeicher.lese().aus).toEqual(['KAUF_OHNE_RESERVE']);
    expect(screen.getByRole('status').textContent).toMatch(/sind aus/);
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(mentorSpeicher.lese().aus).toEqual([]);
  });

  it('auf der nächsten Seite steht nur eine Zeile, „Lesen“ zeigt wieder alles', () => {
    const karte = (
      <MentorKarte hinweis={{ thema: 'FRUEHWARNUNG', reaktion: 'HINWEIS' }} fakt={null} monat={MONAT} />
    );
    const erste = render(karte);
    expect(screen.getByRole('button', { name: 'Warum zeigst du mir das?' })).toBeTruthy();
    erste.unmount();
    render(karte);
    expect(screen.getByRole('region', { name: /Frühwarnung bei der Liquidität/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Warum zeigst du mir das?' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Lesen' }));
    expect(screen.getByRole('button', { name: 'Warum zeigst du mir das?' })).toBeTruthy();
    expect(document.activeElement?.textContent).toBe('Frühwarnung bei der Liquidität');
  });

  it('ohne Hinweis zeigt sie nichts', () => {
    render(<MentorKarte hinweis={null} fakt={null} monat={MONAT} />);
    expect(screen.queryByRole('region')).toBeNull();
  });
});

describe('MentorPanel (O-03, Z20 T7)', () => {
  const ruhig = { pfad: '/spiel/aktuell/markt', bereich: 'markt', monat: MONAT, aktiv: [], hinweis: null };

  it('Fokus auf die Überschrift, vier Blöcke in fester Reihenfolge, Leerzustand mit Glossar-Suche', () => {
    render(<MentorPanel mentor={ruhig} hilfestufe={2} onClose={() => {}} ausloeser={createRef()} />);
    expect(document.activeElement?.textContent).toBe('Mentor');
    const h3 = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(h3).toEqual(['Was kann ich hier tun?', 'Prüffragen', 'Lernen', 'Hilfe']);
    expect(screen.getByText(/Hier gibt es gerade nichts Besonderes/)).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: 'Im Glossar nachschlagen' })).toBeTruthy();
    expect(screen.getByText(/Angebote mit der Bierdeckelrechnung/)).toBeTruthy();
  });

  it('zeigt Prüffragen der aktiven Themen, Esc schließt und gibt den Fokus zurück', () => {
    const knopf = document.createElement('button');
    document.body.append(knopf);
    const ref = { current: knopf };
    const zu = vi.fn();
    const mentor = {
      ...ruhig,
      aktiv: [{ thema: 'BINDUNG_OHNE_ANSCHLUSS' as const, fakt: 'Bindungsende: Januar 2027.' }],
    };
    render(<MentorPanel mentor={mentor} hilfestufe={1} onClose={zu} ausloeser={ref} />);
    expect(screen.getByText('Bindungsende: Januar 2027.')).toBeTruthy();
    expect(screen.getByText('Wie hoch ist die Restschuld zum Bindungsende?')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('region', { name: 'Mentor' }), { key: 'Escape' });
    expect(zu).toHaveBeenCalled();
    expect(document.activeElement).toBe(knopf);
    knopf.remove();
  });
});
