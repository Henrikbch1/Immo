// @vitest-environment jsdom
import { neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const takt = vi.hoisted(() => ({ pausen: 0 }));
vi.mock('../../spiel/welt.ts', () => ({
  weltDerApp: () => null,
  weltFuerNeuesSpiel: () => null,
  waehleWelt: () => {},
}));
vi.mock('../../spiel/takt.ts', () => ({
  zeitscheiben: () => () => {
    takt.pausen += 1;
    return new Promise<void>((ok) => setTimeout(ok, 0));
  },
}));

const { Prognose } = await import('./Prognose.tsx');
afterEach(cleanup);

const s4 = (): Spielstand => neuesSpiel({ profilId: 'S4', seed: '00112233445566778899aabbccddeeff' });

describe('Prognose (S-27)', () => {
  it('rechnet mit Selbständigkeit (S4) zu Ende', async () => {
    render(<Prognose stand={s4()} />);
    expect(screen.getByRole('status').textContent).toContain('wird gerechnet');
    expect(
      await screen.findByRole('button', { name: 'Prognose als Tabelle anzeigen' }, { timeout: 10_000 }),
    ).toBeTruthy();
  });

  it('ein Rechenfehler wird gemeldet statt endlos zu rechnen', async () => {
    const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = s4();
    render(<Prognose stand={{ ...s, meta: { ...s.meta, seed: 'kaputt' } }} />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/ließ sich .* nicht rechnen/);
    expect(screen.queryByText('Die Prognose wird gerechnet.')).toBeNull();
    konsole.mockRestore();
  });

  it('Verlassen der Seite bricht die Rechnung ab (P-02)', async () => {
    takt.pausen = 0;
    const { unmount } = render(<Prognose stand={s4()} />);
    await vi.waitFor(() => expect(takt.pausen).toBeGreaterThan(2));
    unmount();
    const beimVerlassen = takt.pausen;
    await new Promise((ok) => setTimeout(ok, 100));
    expect(takt.pausen).toBe(beimVerlassen);
    expect(beimVerlassen).toBeLessThan(9 * 12);
  });
});
