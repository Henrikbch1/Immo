// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Rechtsform } from './Rechtsform.tsx';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
afterEach(cleanup);

const text = (el: Element) => (el.textContent ?? '').replace(/[  ]/g, ' ');

describe('Rechner Privat oder GmbH', () => {
  it('zeigt drei Formen, die Steuer der GmbH mit Kürzung und ohne Kürzung die Gewerbesteuer', () => {
    const { container } = render(<Rechtsform />);
    const tabelle = screen.getByRole('table', { name: /je Rechtsform/ });
    expect(text(tabelle)).toContain('Holding mit GmbH');
    expect(screen.getByRole('button', { name: /Steuern GmbH: 4.273\s€/ })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Erweiterte Gewerbesteuerkürzung greift'));
    expect(screen.getByRole('button', { name: /Steuern GmbH: 8.053\s€/ })).toBeTruthy();
    expect(text(container)).toContain('am meisten');
    expect(text(container)).not.toMatch(/[–—]/);
  });

  it('Steuerjahr ohne Tausenderpunkt, Verlust ohne Belastung', () => {
    render(<Rechtsform />);
    const jahr = screen.getByLabelText('Steuerjahr') as HTMLInputElement;
    fireEvent.change(jahr, { target: { value: '2032' } });
    expect(jahr.value).toBe('2032');
    fireEvent.change(screen.getByLabelText('Überschuss aus Vermietung im Jahr'), {
      target: { value: '-10.000' },
    });
    expect(screen.getAllByText('entfällt')).toHaveLength(3);
  });

  it('meldet ungültige Eingaben', () => {
    render(<Rechtsform />);
    fireEvent.change(screen.getByLabelText('Steuerjahr'), { target: { value: '1999' } });
    expect(screen.getByRole('alert').textContent).toContain('Bitte prüfe');
  });
});
