// @vitest-environment jsdom
import { monthIndex } from '@immo/sim-core';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Kalenderblatt } from './Kalenderblatt.tsx';

afterEach(cleanup);

describe('Kalenderblatt', () => {
  it('zeigt Jahr und Monat', () => {
    const { container } = render(<Kalenderblatt monat={monthIndex(2026, 11)} groesse="normal" />);
    expect(container.textContent).toMatch(/2026/);
  });

  it('ohne Spiel ein leeres Blatt mit Hinweis', () => {
    const { container } = render(<Kalenderblatt monat={null} groesse="gross" />);
    expect(container.textContent).toMatch(/Kein Spiel/i);
  });

  it('alle Größen rendern, auch mit Wechselanimation', () => {
    for (const g of ['klein', 'normal', 'gross'] as const) {
      const { container, rerender } = render(
        <Kalenderblatt monat={monthIndex(2026, 11)} groesse={g} animiereWechsel />,
      );
      rerender(<Kalenderblatt monat={monthIndex(2026, 12)} groesse={g} animiereWechsel />);
      expect(container.textContent).toMatch(/2026/);
      cleanup();
    }
  });
});
