// @vitest-environment jsdom
import { monthIndex } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

const { Zeitleiste, jahresendeZiel } = await import('./Zeitleiste.tsx');
afterEach(cleanup);

describe('Zeitleiste', () => {
  it('ohne Spiel: Link auf „Neues Spiel“, kein Weiter', () => {
    render(<Zeitleiste monat={null} kontostandCent={null} offeneEntscheidungen={0} />);
    expect(screen.getByRole('link', { name: 'Neues Spiel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Weiter/ })).toBeNull();
  });

  it('mit Spiel: Weiter schaltet einen Monat, Kontostand und offene Entscheidungen sind sichtbar', () => {
    const onWeiter = vi.fn();
    render(
      <Zeitleiste
        monat={monthIndex(2026, 11)}
        kontostandCent={4_500_000}
        offeneEntscheidungen={2}
        onWeiter={onWeiter}
      />,
    );
    expect(screen.getByText(/45\.000/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Weiter\s*zum nächsten Monat/ }));
    expect(onWeiter).toHaveBeenCalledOnce();
  });

  it('Jahresabschluss: der Hinweis ist ein Link und blockiert Weiter nicht', () => {
    render(
      <Zeitleiste
        monat={monthIndex(2028, 1)}
        kontostandCent={100_000}
        offeneEntscheidungen={0}
        abschluss={{ jahr: 2027, text: '2 Pflichten offen' }}
        onWeiter={() => {}}
      />,
    );
    expect(screen.getByRole('link', { name: '2 Pflichten offen' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /^Weiter\s*zum nächsten Monat/ }).getAttribute('aria-disabled'),
    ).toBeNull();
  });

  it('Rückgängig-Knopf nennt die Aktion', () => {
    const onClick = vi.fn();
    render(
      <Zeitleiste
        monat={monthIndex(2026, 11)}
        kontostandCent={0}
        offeneEntscheidungen={0}
        onWeiter={() => {}}
        rueckgaengig={{ aktion: 'Besichtigung gebucht', onClick }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Rückgängig/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('Weiter ist während der Berechnung als beschäftigt markiert', () => {
    render(
      <Zeitleiste
        monat={monthIndex(2026, 11)}
        kontostandCent={0}
        offeneEntscheidungen={0}
        onWeiter={() => {}}
        beschaeftigt
      />,
    );
    expect(
      screen.getByRole('button', { name: /^Weiter\s*zum nächsten Monat/ }).getAttribute('aria-busy'),
    ).toBe('true');
  });

  it('„Weiter bis“ nennt die Grenze im Dativ (B-14)', () => {
    render(
      <Zeitleiste
        monat={monthIndex(2026, 11)}
        kontostandCent={0}
        offeneEntscheidungen={0}
        onWeiter={() => {}}
        onWeiterBis={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Weiter bis/ }));
    expect(screen.getByText(/spätestens nach 24\sMonaten\./)).toBeTruthy();
  });

  it('Jahresende: Ziel ist der Januar danach', () => {
    expect(jahresendeZiel(monthIndex(2026, 11))).toBe(monthIndex(2027, 1));
  });
});

describe('Zeitleiste: Aktionspunkte (Z13)', () => {
  it('zeigt freie AP als Zahl mit Text, bei 0 mit Engpass-Hinweis; ohne Angabe nichts', () => {
    const { rerender } = render(
      <Zeitleiste monat={monthIndex(2026, 11)} kontostandCent={0} offeneEntscheidungen={0} apFrei={7} />,
    );
    expect(screen.getByText('7 frei')).toBeTruthy();
    rerender(
      <Zeitleiste monat={monthIndex(2026, 11)} kontostandCent={0} offeneEntscheidungen={0} apFrei={0} />,
    );
    expect(screen.getByText('0 frei, Engpass')).toBeTruthy();
    rerender(<Zeitleiste monat={monthIndex(2026, 11)} kontostandCent={0} offeneEntscheidungen={0} />);
    expect(screen.queryByText('Aktionspunkte')).toBeNull();
  });

  it('auf dem Handy stehen die freien Punkte unter dem Kontostand (U-03)', () => {
    render(
      <Zeitleiste
        monat={monthIndex(2026, 11)}
        kontostandCent={4_500_000}
        offeneEntscheidungen={0}
        apFrei={12}
        kompakt
      />,
    );
    expect(screen.getByText('12 Punkte frei')).toBeTruthy();
    expect(screen.getByText('Aktionspunkte: 12 frei')).toBeTruthy();
  });
});
