// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  zustand: { stand: null as unknown, ladezustand: 'bereit', loeschfehler: null as unknown },
  befehl: vi.fn(() => ({ ok: true })),
  loesche: vi.fn(async () => true),
}));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../spiel/app.ts', () => ({
  spielStore: { loesche: m.loesche },
  useSpiel: () => m.zustand,
}));
vi.mock('../spiel/hooks.ts', () => ({ useBefehl: () => m.befehl }));

const { Einstellungen } = await import('./Einstellungen.tsx');
afterEach(() => {
  cleanup();
  m.zustand = { stand: null, ladezustand: 'bereit', loeschfehler: null };
  m.befehl.mockClear();
  m.loesche.mockClear();
});

const spielstand = {
  meta: { profilId: 'S1' },
  uhr: { monat: 0 },
  konten: { giroCent: 1_234_500 },
  einstellungen: { hilfestufe: 2, monatsbericht: 'AUTO' },
};

describe('Einstellungen', () => {
  it('ohne Spiel: Darstellung wählbar, Spielstand-Hinweise mit Link', () => {
    render(<Einstellungen />);
    fireEvent.click(screen.getByRole('radio', { name: /Dunkel/ }));
    expect((screen.getByRole('radio', { name: /Dunkel/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(/Kein Spiel gespeichert/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Neues Spiel starten' })).toBeTruthy();
    expect(screen.getByText(/Starte ein Spiel, um sie zu wählen/)).toBeTruthy();
  });

  it('Ladezustand und Löschfehler erscheinen als Hinweis', () => {
    m.zustand = { stand: null, ladezustand: 'laedt', loeschfehler: null };
    const { unmount } = render(<Einstellungen />);
    expect(screen.getByText(/Spielstand wird geladen/)).toBeTruthy();
    unmount();
    m.zustand = { stand: null, ladezustand: 'bereit', loeschfehler: new Error('x') };
    render(<Einstellungen />);
    expect(screen.getByText(/nicht gelöscht/)).toBeTruthy();
  });

  it('mit Spiel: Hilfestufe und Bericht senden Befehle, Löschen mit Rückfrage', async () => {
    m.zustand = { stand: spielstand, ladezustand: 'bereit', loeschfehler: null };
    render(<Einstellungen />);
    fireEvent.click(screen.getByRole('radio', { name: /Profi/ }));
    expect(m.befehl).toHaveBeenCalledWith({ typ: 'hilfestufeSetzen', stufe: 3 });
    const bericht = screen.getAllByRole('radio').filter((r) => r.getAttribute('name') === 'monatsbericht');
    const anderer = bericht.find((r) => !(r as HTMLInputElement).checked) as HTMLInputElement;
    fireEvent.click(anderer);
    expect(m.befehl).toHaveBeenCalledWith({ typ: 'monatsberichtSetzen', modus: anderer.value });

    fireEvent.click(screen.getByRole('button', { name: 'Spiel löschen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('button', { name: 'Spiel endgültig löschen' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Spiel löschen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spiel endgültig löschen' }));
    await waitFor(() => expect(m.loesche).toHaveBeenCalledOnce());
  });

  it('zeigt den Fehlertext, wenn der Befehl scheitert', () => {
    m.zustand = { stand: spielstand, ladezustand: 'bereit', loeschfehler: null };
    m.befehl.mockReturnValueOnce({ ok: false, fehler: { code: 'ANGEBOT_UNBEKANNT' } } as never);
    render(<Einstellungen />);
    fireEvent.click(screen.getByRole('radio', { name: /Lernmodus/ }));
    expect(screen.getByText('Dieses Angebot gibt es in deinem Spiel nicht.')).toBeTruthy();
  });
});
