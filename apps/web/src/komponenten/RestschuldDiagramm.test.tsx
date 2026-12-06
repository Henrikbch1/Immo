// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { RestschuldDiagramm } from './RestschuldDiagramm.tsx';

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const werte = (n: number) => Array.from({ length: n + 1 }, (_, j) => 30_000_000 - j * 1_000_000);

describe('RestschuldDiagramm', () => {
  it('bedient den Schieber per Tastatur und zeigt die Werte', () => {
    render(
      <RestschuldDiagramm
        reihen={[{ name: 'Bank A', farbe: '--series-1', werte: werte(20) }]}
        zinsbindungJahre={10}
      />,
    );
    const regler = screen.getByRole('slider');
    expect(regler.getAttribute('aria-valuetext')).toBe('Kein Jahr gewählt');
    fireEvent.keyDown(regler, { key: 'ArrowRight' });
    expect(regler.getAttribute('aria-valuenow')).toBe('0');
    expect(regler.getAttribute('aria-valuetext')).toMatch(/Auszahlung/);
    fireEvent.keyDown(regler, { key: 'ArrowRight' });
    expect(regler.getAttribute('aria-valuetext')).toMatch(/Ende Jahr 1/);
    fireEvent.keyDown(regler, { key: 'End' });
    expect(regler.getAttribute('aria-valuenow')).toBe('20');
    fireEvent.keyDown(regler, { key: 'ArrowLeft' });
    expect(regler.getAttribute('aria-valuenow')).toBe('19');
    fireEvent.keyDown(regler, { key: 'Home' });
    expect(regler.getAttribute('aria-valuenow')).toBe('0');
    expect(screen.getByRole('status').textContent).toMatch(/Auszahlung/);
    fireEvent.keyDown(regler, { key: 'Escape' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('mehrere Reihen bekommen eine Legende, Blur blendet den Wert aus', () => {
    render(
      <RestschuldDiagramm
        reihen={[
          { name: 'Bank A', farbe: '--series-1', werte: werte(40) },
          { name: 'Bank B', farbe: '--series-2', werte: werte(40) },
        ]}
        zinsbindungJahre={50}
      />,
    );
    expect(screen.getAllByText('Bank A').length).toBeGreaterThan(0);
    const regler = screen.getByRole('slider');
    fireEvent.keyDown(regler, { key: 'ArrowUp' });
    fireEvent.keyDown(regler, { key: 'ArrowDown' });
    expect(screen.getByRole('status')).toBeTruthy();
    fireEvent.blur(regler);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
