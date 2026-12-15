// @vitest-environment jsdom
import { CHALLENGES, challengeSpiel, spieleMusterloesung } from '@immo/content';
import type { ChallengeErgebnis, MonthIndex, Spielstand } from '@immo/sim-core';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bedingungZeilen, fristText, laufendeChallenge } from '../seiten/challenges/ansicht.ts';
import { weltDerApp } from '../spiel/welt.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children }: { children: ReactNode }) => <a href="#v">{children}</a>,
}));
const { ChallengeBanner } = await import('./ChallengeBanner.tsx');

const welt = weltDerApp();
const c1 = CHALLENGES.find((c) => c.id === 'C1');
if (!c1) throw new Error('C1');
const laeuft = challengeSpiel(c1, welt, { ironman: false });
afterEach(cleanup);

describe('Challenge-Banner', () => {
  it('während der Challenge: Aufgabe, Frist und Weg zum Stand', () => {
    render(<ChallengeBanner stand={laeuft} pfad="/spiel/aktuell/cockpit" />);
    expect(screen.getByRole('status').textContent).toContain(c1.aufgabe);
    expect(screen.getByText(/Monate Frist/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Stand ansehen' })).toBeTruthy();
  });

  it('nach dem Ausgang: Weg zum Vergleich', () => {
    const fertig = spieleMusterloesung(laeuft, welt, c1).stand;
    render(<ChallengeBanner stand={fertig} pfad="/spiel/aktuell/cockpit" />);
    expect(screen.getByRole('link', { name: 'Zum Vergleich' })).toBeTruthy();
  });

  it('nicht auf den Challenge-Seiten und nicht ohne Challenge', () => {
    const { container } = render(<ChallengeBanner stand={laeuft} pfad="/challenges/C1" />);
    expect(container.textContent).toBe('');
    const ohne = {
      ...laeuft,
      meta: { ...laeuft.meta, challenge: { ...laeuft.meta.challenge, id: 'X9' } },
    } as Spielstand;
    expect(render(<ChallengeBanner stand={ohne} pfad="/" />).container.textContent).toBe('');
  });
});

describe('Ansichtshelfer', () => {
  it('Frist im Singular und Plural, Ausgang als Wort', () => {
    const e = (status: ChallengeErgebnis['status'], restMonate: number) =>
      ({ status, restMonate }) as ChallengeErgebnis;
    expect(fristText(e('LAEUFT', 1))).toBe('Noch 1 Monat Frist');
    expect(fristText(e('LAEUFT', 3))).toBe('Noch 3 Monate Frist');
    expect(fristText(e('ERREICHT', 0))).not.toMatch(/Frist/);
  });

  it('laufende Challenge nur aus dem Inhalt; Bedingungen ohne Stand offen', () => {
    expect(laufendeChallenge(null, CHALLENGES)).toBeUndefined();
    expect(laufendeChallenge(laeuft, CHALLENGES)?.id).toBe('C1');
    expect(
      laufendeChallenge({ ...laeuft, uhr: { ...laeuft.uhr, monat: 0 as MonthIndex } }, []),
    ).toBeUndefined();
    expect(bedingungZeilen(c1, []).every((b) => !b.erfuellt && !b.verletzt)).toBe(true);
  });
});
