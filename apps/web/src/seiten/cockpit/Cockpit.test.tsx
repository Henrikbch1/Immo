// @vitest-environment jsdom
import { bucheSofort, type MonthIndex, monatsSchritt, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { monatsAufteilung } from '../../spiel/auswertung.ts';
import { weltDerApp } from '../../spiel/welt.ts';

const holder = vi.hoisted(() => ({ stand: null as Spielstand | null }));

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', () => ({
  spielStore: {},
  useSpiel: () => ({ stand: holder.stand, ladezustand: holder.stand ? 'bereit' : 'laedt' }),
}));
vi.mock('../../spiel/postAnzeige.ts', async (orig) => ({
  ...(await orig<typeof import('../../spiel/postAnzeige.ts')>()),
  useAbschlussAnzeige: () => 'zeigen' as const,
}));

const { Cockpit } = await import('./Cockpit.tsx');
afterEach(cleanup);

const normal = (t: string | null) => (t ?? '').replace(/[\u00a0\u202f]/g, ' ');
const stand = (): Spielstand => neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });

describe('Cockpit', () => {
  it('Ladezustand ohne Spiel', () => {
    holder.stand = null;
    render(<Cockpit />);
    expect(screen.getByText('Dein Spielstand wird geladen.')).toBeTruthy();
  });

  it('zeigt Konto, Zu entscheiden, Demnächst und Kontoauszug unter einer h1', () => {
    holder.stand = stand();
    render(<Cockpit />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeTruthy();
    for (const name of ['Konto', 'Nächster Schritt', 'Zu entscheiden', 'Demnächst', 'Kontoauszug'])
      expect(
        screen.getByRole('heading', { level: 2, name: new RegExp(`^${name}( \\(\\d+\\))?$`) }),
      ).toBeTruthy();
    expect(screen.getByText('Nichts offen. Du kannst den Monat abschließen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Wie wurde das berechnet?' })).toBeTruthy();
  });

  it('Ziel-Block: freie AP und ohne Debrief ein Hinweis statt eines Vorsatzes', () => {
    holder.stand = stand();
    render(<Cockpit />);
    expect(screen.getByRole('heading', { level: 2, name: 'Dein Ziel' })).toBeTruthy();
    expect(screen.getByText(/Aktionspunkte frei/)).toBeTruthy();
    expect(screen.getByText(/Noch kein Vorsatz/)).toBeTruthy();
  });

  it('Ziel-Block zeigt den Vorsatz aus dem Debrief (AK-S36-4)', () => {
    const s = stand();
    holder.stand = {
      ...s,
      jahresabschluss: {
        '2026': {
          jahr: 2026,
          bereitMonat: s.uhr.monat,
          debrief: 'ABGESCHLOSSEN',
          karte: 4,
          vorsatz: 'Ich prüfe jedes Angebot zweimal.',
          vorsatzMonat: s.uhr.monat,
        } as never,
      },
    };
    render(<Cockpit />);
    expect(screen.getByText('Ich prüfe jedes Angebot zweimal.')).toBeTruthy();
  });

  it('keine Gedankenstriche und keine Mittelpunkte', () => {
    holder.stand = stand();
    const { container } = render(<Cockpit />);
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('Kauf im letzten Monat: Einnahmen und Ausgaben statt „Gehalt“ und „Lebenshaltung“, aufgeteilt nach Herkunft (B-02)', () => {
    let s = stand();
    s = bucheSofort(s, { art: 'DARLEHEN_AUSZAHLUNG', betragCent: 5_700_000 });
    s = bucheSofort(s, { art: 'KAUFPREIS', betragCent: -7_800_000 });
    s = bucheSofort(s, { art: 'MIETE_KALT', betragCent: 40_000 });
    s = monatsSchritt(s, null);
    holder.stand = s;
    render(<Cockpit />);
    const konto = normal(screen.getByRole('region', { name: 'Konto' }).textContent);
    expect(konto).toMatch(/Einnahmen minus .* Ausgaben/);
    expect(konto).not.toMatch(/€ Gehalt minus/);
    expect(konto).toContain('Objekte: Mieten, Kosten und Raten+400,00 €');
    expect(konto).toContain('Einmaliges: Kauf, Darlehen, Steuern−21.000,00 €');
    const saldo = s.historie.at(-1)?.saldoCent;
    const a = monatsAufteilung(s, s.historie.at(-1)?.monat as MonthIndex);
    expect(a.bereiche.reduce((x, b) => x + b.saldoCent, 0)).toBe(saldo);
  });

  it('ohne Objekte bleibt der einfache Satz mit Gehalt und Lebenshaltung', () => {
    holder.stand = monatsSchritt(stand(), null);
    render(<Cockpit />);
    const konto = normal(screen.getByRole('region', { name: 'Konto' }).textContent);
    expect(konto).toMatch(/€ Gehalt minus .* € Lebenshaltung\./);
    expect(konto).not.toContain('Haushalt:');
  });

  it('S5: der Hinweis auf die fehlende geerbte Wohnung steht nur bei älteren Spielständen (B-07)', () => {
    const neu = neuesSpiel({ profilId: 'S5', seed: '00112233445566778899aabbccddeeff', welt: weltDerApp() });
    const hinweis = () => screen.getByRole('region', { name: 'Nächster Schritt' }).textContent;
    holder.stand = neu;
    render(<Cockpit />);
    expect(hinweis()).not.toContain('geerbte Wohnung aus deinem Profil');
    cleanup();
    const vorlage = Object.values(neu.posteingang)[0] as (typeof neu.posteingang)[string];
    holder.stand = {
      ...neu,
      objekte: {},
      einheiten: {},
      posteingang: { E: { ...vorlage, id: 'E', code: 'ERBE_ETW_FOLGT', params: { profilId: 'S5' } } },
    };
    render(<Cockpit />);
    expect(hinweis()).toContain('fehlt in diesem älteren Spielstand');
    expect(hinweis()).not.toMatch(/Sprint/);
  });
});
