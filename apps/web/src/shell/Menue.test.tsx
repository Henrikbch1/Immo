// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, onClick }: { children: ReactNode; to: string; onClick?: () => void }) => (
    <a href={to} onClick={onClick}>
      {children}
    </a>
  ),
}));

const { Menue } = await import('./Menue.tsx');
afterEach(cleanup);

describe('Profilmenü', () => {
  it('öffnet und schließt per Knopf und Escape, Fokus kehrt zurück', () => {
    render(<Menue spielId="aktuell" />);
    const knopf = screen.getByRole('button', { name: 'Menü' });
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(knopf);
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('link', { name: 'Spielstände' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Spiel speichern unter …' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(knopf);
  });

  it('Klick außerhalb schließt, Klick auf einen Eintrag schließt ebenfalls', () => {
    render(<Menue spielId="aktuell" />);
    const knopf = screen.getByRole('button', { name: 'Menü' });
    fireEvent.click(knopf);
    fireEvent.mouseDown(document.body);
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(knopf);
    fireEvent.click(screen.getByRole('link', { name: 'Einstellungen' }));
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
  });
});
