// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RueckgaengigToast, TOAST_MINDESTDAUER_MS } from './RueckgaengigToast.tsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('RueckgaengigToast', () => {
  it('sagt den Text an und nimmt per Knopf zurück', () => {
    const zurueck = vi.fn();
    render(<RueckgaengigToast text="Angebot gemerkt" onRueckgaengig={zurueck} onSchliessen={() => {}} />);
    expect(screen.getByRole('status').textContent).toContain('Angebot gemerkt');
    fireEvent.click(screen.getByRole('button', { name: /Rückgängig/ }));
    expect(zurueck).toHaveBeenCalledOnce();
  });

  it('bleibt mindestens 8 Sekunden stehen und schließt dann', () => {
    const zu = vi.fn();
    render(<RueckgaengigToast text="x" onRueckgaengig={() => {}} onSchliessen={zu} dauerMs={1000} />);
    act(() => vi.advanceTimersByTime(TOAST_MINDESTDAUER_MS - 1));
    expect(zu).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(2));
    expect(zu).toHaveBeenCalledOnce();
  });

  it('pausiert bei Tastaturfokus und läuft danach weiter', () => {
    const zu = vi.fn();
    render(<RueckgaengigToast text="x" onRueckgaengig={() => {}} onSchliessen={zu} />);
    const knopf = screen.getByRole('button', { name: /Rückgängig/ });
    act(() => knopf.focus());
    act(() => vi.advanceTimersByTime(TOAST_MINDESTDAUER_MS * 3));
    expect(zu).not.toHaveBeenCalled();
    act(() => knopf.blur());
    act(() => vi.advanceTimersByTime(TOAST_MINDESTDAUER_MS + 1));
    expect(zu).toHaveBeenCalledOnce();
  });

  it('schließt mit Escape', () => {
    const zu = vi.fn();
    render(<RueckgaengigToast text="x" onRueckgaengig={() => {}} onSchliessen={zu} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Rückgängig/ }), { key: 'Escape' });
    expect(zu).toHaveBeenCalledOnce();
  });
});
