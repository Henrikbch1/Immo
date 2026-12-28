// @vitest-environment jsdom
import { LEKTIONEN, lektionPerId } from '@immo/content';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lektionSpeicher } from '../../lektion/fortschritt.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => (
    <a href={params ? to.replace('$id', params.id ?? '') : to}>{children}</a>
  ),
  useNavigate: () => () => Promise.resolve(),
}));
vi.mock('../../spiel/app.ts', () => ({ useSpiel: () => ({ stand: null }) }));

const { Lektion } = await import('./Lektion.tsx');
const { naechsteLektion, startFall } = await import('./ansicht.ts');
const { ReglerSchritt } = await import('./Schritte.tsx');
const { SchnittUebung } = await import('../uebung/SchnittUebung.tsx');
const { uebungSpeicher } = await import('../../uebung/fortschritt.ts');
const { Akademie } = await import('../akademie/Akademie.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
beforeEach(() => lektionSpeicher.vergiss());
afterEach(cleanup);

describe('S-35 Lektion (Z20 T3)', () => {
  it('führt Schritt für Schritt bis zur Abschlussfrage und speichert den Fortschritt', () => {
    render(<Lektion id="l01" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Erst rechnen, dann anrufen' })).toBeTruthy();
    expect(screen.getByText(/Rechnen, Lektion 1 von 12/)).toBeTruthy();
    const l = LEKTIONEN[0];
    for (let i = 1; i < (l?.schritte.length ?? 0); i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
      // Fokus springt auf die Überschrift des neuen Schritts (AK-S35-1, ohne Maus nutzbar).
      expect(document.activeElement?.textContent).toMatch(new RegExp(`^Schritt ${i + 1} von`));
    }
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Kaufnebenkosten, Hausgeld und Bankrate/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Antwort prüfen' }));
    expect(screen.getByText('Richtig.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lektion abschließen' }));
    expect(screen.getByRole('heading', { name: 'Lektion abgeschlossen' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Nächste Lektion/ }).getAttribute('href')).toBe('/lektion/l02');
    expect(lektionSpeicher.lese().lektionen.l01).toEqual({ abgeschlossen: true, ersteAntwortRichtig: true });
  });

  it('der Regler rechnet die Bierdeckelrechnung neu', () => {
    render(<Lektion id="l01" />);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    const regler = screen.getByRole('slider');
    fireEvent.change(regler, { target: { value: '150000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getAllByRole('button', { name: /^Bruttomietrendite: 6/ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /^Kaufpreisfaktor: 16,7/ })).toHaveLength(2);
  });

  it('der Regler zeigt eigene Zahlen, auch wenn sie außerhalb der Spanne der Lektion liegen', () => {
    const l = lektionPerId('l29') as (typeof LEKTIONEN)[number];
    const s = l.schritte.find((x) => x.art === 'REGLER') as Parameters<typeof ReglerSchritt>[0]['s'];
    const fall = { ...startFall(l), kaufpreis: 95_000 };
    render(<ReglerSchritt s={s} fall={fall} start={fall} setze={() => {}} />);
    expect(screen.getByRole('status').textContent).toMatch(/^95\.000\s€$/);
    const regler = screen.getByRole('slider') as HTMLInputElement;
    expect(regler.getAttribute('aria-valuetext')).toMatch(/^95\.000\s€$/);
    expect(Number(regler.min)).toBeLessThan(95_000);
    expect(Number(regler.max)).toBe(240_000);
  });

  it('ohne Spiel gibt es den Hinweis statt „Mit meinen Zahlen rechnen“', () => {
    render(<Lektion id="l05" />);
    expect(screen.queryByRole('button', { name: 'Mit meinen Zahlen rechnen' })).toBeNull();
    expect(screen.getByText(/Mit einem laufenden Spiel/)).toBeTruthy();
  });

  it('Lektion ohne Wohnung nennt ihre echten Beispielwerte und bietet keine eigenen Zahlen an', () => {
    render(<Lektion id="l23" />);
    expect(screen.getByText(/30\.000\s€ Überschuss und 60\.000\s€ übriges Einkommen/)).toBeTruthy();
    expect(screen.queryByText(/in Bremen/)).toBeNull();
    expect(screen.queryByText(/Mit einem laufenden Spiel/)).toBeNull();
  });

  const bisSchritt = (n: number) => {
    for (let i = 1; i < n; i++) fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
  };

  it('Lektion mit Zeichnungen: keine Rechenzeile, Vergleich löst mit Befunden auf, Faustregeln stehen als geschätzt', () => {
    render(<Lektion id="l24" />);
    expect(screen.queryByText(/Rechnet mit/)).toBeNull();
    bisSchritt(4);
    expect(
      screen.getAllByRole('img', { name: /^Wohnung [AB]\. Grundriss\..*Türen:.*Fenster nach/ }),
    ).toHaveLength(2);
    // Vor der Antwort verrät nichts an den Plänen die Lösung.
    const vorher = screen.getAllByText('Spricht dagegen').length;
    fireEvent.click(screen.getByRole('radio', { name: 'Wohnung A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Antwort prüfen' }));
    expect(screen.getByText('Nicht ganz. Richtig ist: Wohnung B')).toBeTruthy();
    expect(screen.getAllByText('Spricht dagegen')).toHaveLength(vorher + 2);
    expect(screen.getByText(/^Geschätzt:/)).toBeTruthy();
  });

  it('Suchbild: Tipp in den Plan wählt das Zimmer, die Lösung kommt aus der Zeichnung', () => {
    const { container } = render(<Lektion id="l25" />);
    bisSchritt(3);
    const flaechen = container.querySelectorAll('.waehlbar');
    // Nur die drei Zimmer der Liste, nicht Flur, Küche oder Bad: Jeder Klick hat eine Wirkung.
    expect(flaechen).toHaveLength(3);
    for (const f of flaechen) {
      const vorher = container.querySelector<HTMLInputElement>('input:checked');
      fireEvent.click(f);
      expect(container.querySelectorAll('input:checked')).toHaveLength(1);
      expect(container.querySelector('input:checked')).not.toBe(vorher);
    }
    fireEvent.click(screen.getByRole('radio', { name: /^Schlafen/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Antwort prüfen' }));
    expect(screen.getByText('Richtig.')).toBeTruthy();
    expect(container.querySelectorAll('.waehlbar')).toHaveLength(0);
  });

  it('eigenes Beispiel steht in der Rechenzeile, die letzte Lektion eines Bereichs führt in den nächsten', () => {
    render(<Lektion id="l33" />);
    expect(screen.getByText(/dem Beispiel: 32\sm² für 95\.000\s€/)).toBeTruthy();
    expect(naechsteLektion('l20')?.id).toBe('l21');
    expect(naechsteLektion('l21')?.id).toBe('l24');
    expect(naechsteLektion('l42')?.id).toBe('l19');
  });

  it('unbekannte Lektion: Hinweis mit Weg zur Akademie', () => {
    render(<Lektion id="l99" />);
    expect(screen.getByRole('heading', { name: 'Diese Lektion gibt es nicht' })).toBeTruthy();
  });
});

describe('Akademie (Z20)', () => {
  it('listet alle Lektionen nach Bereichen mit Status als Wort', () => {
    lektionSpeicher.schreibe({ lektionen: { l02: { abgeschlossen: true, ersteAntwortRichtig: false } } });
    render(<Akademie />);
    const liste = screen.getByRole('heading', { name: 'Mikro-Lektionen' }).parentElement as HTMLElement;
    expect(liste.querySelectorAll('ol > li')).toHaveLength(LEKTIONEN.length);
    expect(liste.querySelectorAll('details')).toHaveLength(6);
    expect(screen.getByText(new RegExp(`Abgeschlossen: 1 von\\s${LEKTIONEN.length}`))).toBeTruthy();
    expect(screen.getAllByText('abgeschlossen')).toHaveLength(1);
    expect(screen.getAllByText('offen')).toHaveLength(LEKTIONEN.length - 1);
    expect(screen.getByText(new RegExp(`${LEKTIONEN.length} kurze Lektionen in 6 Bereichen`))).toBeTruthy();
    expect(screen.getByText('1 von 12 abgeschlossen')).toBeTruthy();
  });
});

describe('Übung Schnitt erkennen', () => {
  it('fragt, löst auf, zählt die Antwort und zeigt ein neues Paar mit Fokus auf der Überschrift', () => {
    uebungSpeicher.vergiss();
    render(<SchnittUebung />);
    expect(screen.getByRole('heading', { name: /^Paar 1:/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Nächstes Paar' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Wohnung A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Antwort prüfen' }));
    expect(screen.getByText(/Den größten Unterschied macht hier/)).toBeTruthy();
    expect(uebungSpeicher.lese().letzte).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Nächstes Paar' }));
    expect(document.activeElement?.textContent).toMatch(/^Paar 2:/);
    expect(screen.queryByText('Spricht dagegen')).toBeNull();
  });
});
