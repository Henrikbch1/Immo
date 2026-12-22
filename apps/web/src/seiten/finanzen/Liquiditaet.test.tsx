// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MPB_GILT,
  monate,
  startMitObjekt,
  weltMit,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { Liquiditaet } from './Liquiditaet.tsx';

vi.mock('../../spiel/hooks.ts', () => ({ useBefehl: () => () => ({ ok: true as const }) }));

afterEach(cleanup);
const WELT = weltMit(MPB_GILT);
const stand = monate(startMitObjekt(WELT), WELT, 4);

describe('Liquidität (S-27)', () => {
  it('Kopf: Kontostand, Reichweite und Reserve-Schwelle mit Erklärung', () => {
    render(<Liquiditaet stand={stand} />);
    expect(screen.getByText('Kontostand', { selector: 'dt' })).toBeTruthy();
    expect(screen.getByText('Reichweite', { selector: 'dt' })).toBeTruthy();
    expect(screen.getByText('Reserve-Schwelle', { selector: 'dt' })).toBeTruthy();
  });

  it('AK-S27-1: Abgleich mit Häkchentext, mit Kategorie entfällt er', () => {
    render(<Liquiditaet stand={stand} />);
    expect(screen.getByText(/entspricht der Veränderung des Kontostands/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Kategorie'), { target: { value: 'PRIVAT' } });
    expect(screen.getByText(/ein Abgleich mit dem Kontostand entfällt/)).toBeTruthy();
  });

  it('Verlauf lässt sich als Tabelle anzeigen, die Prognose hat ihren eigenen Abschnitt', () => {
    render(<Liquiditaet stand={stand} />);
    fireEvent.click(screen.getByRole('button', { name: 'Als Tabelle anzeigen' }));
    expect(screen.getByRole('table', { name: /Kontostand am Monatsende/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Prognose für die nächsten zwölf Monate/ })).toBeTruthy();
  });

  it('Kontoauszug: ein Posten für das Hausgeld, aufklappbar bis zur Kostenart (U-05)', () => {
    render(<Liquiditaet stand={stand} />);
    const auszug = screen.getByRole('table', { name: 'Kontoauszug' });
    const [knopf] = within(auszug).getAllByRole('button', { name: 'Hausgeld' });
    if (!knopf) throw new Error('kein Posten Hausgeld');
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    expect(within(auszug).queryByText(/Wasserversorgung/)).toBeNull();
    fireEvent.click(knopf);
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    expect(within(auszug).getByText(/Wasserversorgung/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Kategorie'), { target: { value: 'PRIVAT' } });
    expect(within(screen.getByRole('table', { name: 'Kontoauszug' })).queryByText('Hausgeld')).toBeNull();
  });
});
