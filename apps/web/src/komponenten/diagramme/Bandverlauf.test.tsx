// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Bandverlauf } from './Bandverlauf.tsx';

afterEach(cleanup);

describe('Bandverlauf', () => {
  it('die Namen der Linien liegen auch bei schmalem Band nicht übereinander (U-13)', () => {
    const punkte = Array.from({ length: 12 }, (_, i) => {
      const mitte = 3_000_000 + i * 200_000;
      return { monat: 322 + i, p10Cent: mitte - 1_000, p50Cent: mitte, p90Cent: mitte + 1_000 };
    });
    render(<Bandverlauf punkte={punkte} beschreibung="Konto" />);
    const ys = ['günstig', 'Mitte', 'ungünstig'].map((t) => Number(screen.getByText(t).getAttribute('y')));
    expect((ys[1] as number) - (ys[0] as number)).toBeGreaterThanOrEqual(12);
    expect((ys[2] as number) - (ys[1] as number)).toBeGreaterThanOrEqual(12);
  });
});
