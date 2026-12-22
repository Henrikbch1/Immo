// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PortionsEnde, usePortion } from './Portion.tsx';

afterEach(cleanup);

function Liste({ n, start }: { n: number; start?: number }) {
  const p = usePortion(n, start);
  return (
    <>
      <ul>
        {Array.from({ length: p.sichtbar }, (_, i) => (
          <li key={String(i)}>{i}</li>
        ))}
      </ul>
      <PortionsEnde sichtbar={p.sichtbar} gesamt={n} was="Angeboten" onMehr={p.mehr} />
    </>
  );
}
const zeilen = () => screen.getAllByRole('listitem').length;

describe('Lange Listen in Portionen (U-04)', () => {
  it('kurze Listen bleiben ohne Knopf', () => {
    render(<Liste n={25} />);
    expect(zeilen()).toBe(25);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('zeigt 25, dann 50, dann den Rest; der Fokus landet am Ende auf dem Satz', () => {
    render(<Liste n={60} />);
    expect(zeilen()).toBe(25);
    expect(screen.getByRole('status').textContent).toBe('25 von 60 Angeboten zu sehen.');
    fireEvent.click(screen.getByRole('button', { name: 'Weitere 25 anzeigen' }));
    expect(zeilen()).toBe(50);
    fireEvent.click(screen.getByRole('button', { name: 'Restliche 10 anzeigen' }));
    expect(zeilen()).toBe(60);
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('status'));
  });

  it('kehrt auf eine weiter geöffnete Liste zurück', () => {
    render(<Liste n={60} start={50} />);
    expect(zeilen()).toBe(50);
  });
});
