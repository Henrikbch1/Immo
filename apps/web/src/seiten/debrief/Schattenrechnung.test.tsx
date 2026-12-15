// @vitest-environment jsdom
import { monthIndex, type Schattenrechnung } from '@immo/sim-core';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children }: { children: ReactNode }) => <a href="#x">{children}</a>,
}));
const { SchattenKarten, begruendung } = await import('./Schattenrechnung.tsx');
afterEach(cleanup);

const weg = (j: number, zins: number) =>
  ({
    bindungJahre: j,
    sollzinsBp: zins,
    anfTilgungBp: 200,
    rateCent: 90_000,
    zinsenCent: 3_000_000,
    restschuldCent: 18_000_000,
  }) as never;
const R = {
  darlehenId: 'L1',
  antragId: 'A1',
  monat: monthIndex(2026, 12),
  horizontMonate: 60,
  deinWeg: weg(10, 350),
  alternative: weg(5, 320),
  deltaRateCent: -2_500,
  deltaVermoegenCent: 150_000,
  damalsErkennbar: 'TEILWEISE',
  grund: 'GUENSTIGER_KUERZERE_BINDUNG',
} as Schattenrechnung;

describe('Schattenrechnung im Debrief (Z20 T9)', () => {
  it('zeigt „Dein Weg“ und „Alternative“ und immer „Damals erkennbar besser“ mit Begründung (AK-O09-3)', () => {
    render(<SchattenKarten liste={[R]} />);
    expect(screen.getByRole('columnheader', { name: 'Dein Weg' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Alternative' })).toBeTruthy();
    expect(screen.getByText(/Damals erkennbar besser: teilweise\./)).toBeTruthy();
    expect(screen.getByText(/im Dezember 2026 nicht absehbar/)).toBeTruthy();
  });

  it('ohne Snapshot erscheint nichts', () => {
    const { container } = render(<SchattenKarten liste={[]} />);
    expect(container.textContent).toBe('');
  });

  it('Begründungen sprechen über den Prozess, nie von „Fehler“', () => {
    for (const grund of [
      'DEIN_WEG_GUENSTIGER',
      'GUENSTIGER_KUERZERE_BINDUNG',
      'GUENSTIGER_GLEICHE_BINDUNG',
    ] as const)
      expect(begruendung({ ...R, grund })).not.toMatch(/Fehler|schuld/i);
  });
});
