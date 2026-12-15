// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, params, ...rest }: { children: ReactNode; params?: { begriff?: string } }) => (
    <a href={`/glossar/${params?.begriff ?? ''}`} {...rest}>
      {children}
    </a>
  ),
}));
const { Begriff } = await import('./Begriff.tsx');

afterEach(cleanup);

describe('Begriff (Z20 T2)', () => {
  it('verlinkt ins Glossar und zeigt die Kurzdefinition auf Fokus, Esc schließt', () => {
    render(
      <p>
        Der <Begriff id="beleihungsauslauf">Beleihungsauslauf</Begriff> zählt.
      </p>,
    );
    const link = screen.getByRole('link', { name: 'Beleihungsauslauf' });
    expect(link.getAttribute('href')).toBe('/glossar/beleihungsauslauf');
    const tip = screen.getByRole('tooltip', { hidden: true });
    expect(link.getAttribute('aria-describedby')).toBe(tip.id);
    expect(tip.textContent).toContain('Darlehen im Verhältnis zum Beleihungswert');
    expect(tip.className).toContain('group-hover:block');
    fireEvent.focus(link);
    expect(tip.getAttribute('data-zustand')).toBe('fokus');
    expect(tip.className).not.toContain('hidden');
    fireEvent.keyDown(link, { key: 'Escape' });
    expect(tip.className).toMatch(/^hidden /);
  });

  it('ohne Kinder steht das Glossar-Wort, unbekannte IDs bleiben Text', () => {
    render(
      <p>
        <Begriff id="afa" /> und <Begriff id="gibt-es-nicht">Text</Begriff>
      </p>,
    );
    expect(screen.getByRole('link', { name: 'AfA' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Text' })).toBeNull();
  });
});
