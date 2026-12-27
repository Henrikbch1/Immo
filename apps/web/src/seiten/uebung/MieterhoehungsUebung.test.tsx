// @vitest-environment jsdom
import { erhoehungsAufgabe, type MonthIndex } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', () => ({ useSpiel: () => ({ stand: null }) }));
vi.mock('../../spiel/store.ts', () => ({ neuerSeed: () => 'test' }));

const { MieterhoehungsUebung } = await import('./MieterhoehungsUebung.tsx');
const { mieterhoehungsUebung } = await import('../../uebung/fortschritt.ts');
afterEach(cleanup);

const klick = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('Übung Miete erhöhen', () => {
  it('drei richtige Antworten zählen als ein gelöster Fall, danach kommt der nächste', () => {
    mieterhoehungsUebung.speicher.vergiss();
    const { container } = render(<MieterhoehungsUebung />);
    const a = erhoehungsAufgabe('test', 1, 322 as MonthIndex);
    fireEvent.click(screen.getAllByRole('radio')[a.darfHeute ? 0 : 1] as HTMLElement);
    klick('Antwort prüfen');
    klick('Weiter');
    const betrag = String(a.maximumCent / 100).replace('.', ',');
    fireEvent.change(screen.getByRole('textbox', { name: 'Dein Ergebnis' }), { target: { value: betrag } });
    klick('Ergebnis prüfen');
    expect(screen.getByText('Richtig.')).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]/);
    klick('Weiter');
    fireEvent.click(screen.getAllByRole('radio')[2] as HTMLElement);
    klick('Antwort prüfen');
    expect(mieterhoehungsUebung.speicher.lese().letzte).toEqual([true]);
    klick('Nächster Fall');
    expect(document.activeElement?.textContent).toMatch(/^Frage 1 von 3/);
  });
});
