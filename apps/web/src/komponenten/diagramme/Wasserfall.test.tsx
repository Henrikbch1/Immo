// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Wasserfall } from './Wasserfall.tsx';

afterEach(cleanup);

describe('Wasserfall', () => {
  const zeilen = [
    { schluessel: 'anfang', label: 'Anfang', art: 'summe' as const, wertCent: 1_000_000 },
    { schluessel: 'mieten', label: 'Mieten', art: 'delta' as const, wertCent: 125_000 },
    { schluessel: 'hausgeld', label: 'Hausgeld', art: 'delta' as const, wertCent: -41_000 },
    { schluessel: 'ende', label: 'Ende', art: 'summe' as const, wertCent: 1_084_000 },
  ];

  it('hat eine Textbeschreibung als Namen und je Zeile Balken und Wert mit Vorzeichen', () => {
    const { container } = render(
      <Wasserfall zeilen={zeilen} beschreibung="Das Konto ging von 10.000 € auf 10.840 €." />,
    );
    expect(screen.getByRole('img', { name: /Das Konto ging von/ })).toBeTruthy();
    expect(container.querySelectorAll('rect')).toHaveLength(4);
    const texte = [...container.querySelectorAll('text')].map((t) => t.textContent);
    expect(texte.some((t) => t?.startsWith('+1.250'))).toBe(true);
    expect(texte.some((t) => t?.startsWith('−410'))).toBe(true);
  });

  it('Farben nur über Tokens, keine Hex-Werte', () => {
    const { container } = render(<Wasserfall zeilen={zeilen} beschreibung="x" />);
    const fills = [...container.querySelectorAll('[fill],[stroke]')].flatMap((e) => [
      e.getAttribute('fill'),
      e.getAttribute('stroke'),
    ]);
    for (const f of fills) if (f) expect(f).not.toMatch(/^#/);
  });
});
