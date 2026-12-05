// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BEISPIEL_EINGABE } from './ansicht.ts';
import { Kalkulator } from './Kalkulator.tsx';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
afterEach(cleanup);

const text = (el: Element) => (el.textContent ?? '').replace(/[  ]/g, ' ');

describe('Kalkulator (Charakterisierung, Beispielobjekt)', () => {
  it('zeigt Bierdeckel, Kaufnebenkosten, Renditen und Kaskade des Beispielobjekts', () => {
    const { container } = render(<Kalkulator />);
    const t = text(container);
    expect(t).toContain('Bruttorendite 4,50 %: Unter 5 %');
    expect(t).toContain('Kaufpreisfaktor22,22');
    expect(t).toContain('3.076,92 €/m²');
    expect(t).toContain('11.000,00 €'); // Grunderwerbsteuer Bremen
    expect(t).toContain('15.000,00 €'); // Kaufnebenkosten
    expect(t).toContain('215.000,00 €'); // Gesamtkaufkosten
    expect(t).toContain('Rate 925,00 € im Monat');
    expect(t).toContain('185.000,00 €'); // Darlehen
    expect(t).toContain('Nettomietrendite3,57 %');
    expect(t).toContain('Finanzierungsquote92,50 %');
    expect(t).toContain('\u22124.900,30 €'); // Liquidität nach Rücklagen
    expect(t).toContain('\u2212408,36 €');
    expect(t).toContain('Beispielzins Ende 2026');
  });

  it('belegt die Felder mit dem Beispielobjekt', () => {
    render(<Kalkulator />);
    expect((screen.getByLabelText('Kaufpreis') as HTMLInputElement).value).toBe('200.000');
    expect((screen.getByLabelText('Wohnfläche') as HTMLInputElement).value).toBe('65');
    expect((screen.getByLabelText('Bundesland') as HTMLSelectElement).value).toBe('HB');
  });

  it('rechnet bei geänderter Eingabe neu und warnt bei ungültiger', () => {
    const { container } = render(<Kalkulator />);
    const kp = screen.getByLabelText('Kaufpreis');
    fireEvent.change(kp, { target: { value: '100.000' } });
    expect(text(container)).toContain('Bruttorendite 9,00 %');
    fireEvent.change(kp, { target: { value: '' } });
    expect(screen.getByRole('alert').textContent).toContain('Bitte prüfe die markierten Eingaben.');
    expect(text(container)).not.toContain('Gesamtkaufkosten');
  });

  it('zeigt Makler-Feld erst nach Auswahl', () => {
    render(<Kalkulator />);
    expect(screen.queryByLabelText('Maklerprovision (dein Anteil)')).toBeNull();
    fireEvent.click(screen.getByLabelText('Kauf über Makler'));
    expect(screen.getByLabelText('Maklerprovision (dein Anteil)')).toBeTruthy();
  });

  it('übernimmt eine Vorbelegung', () => {
    render(<Kalkulator vorbelegung={{ ...BEISPIEL_EINGABE, kaufpreis: '100.000', land: 'BY' }} />);
    expect((screen.getByLabelText('Kaufpreis') as HTMLInputElement).value).toBe('100.000');
    expect((screen.getByLabelText('Bundesland') as HTMLSelectElement).value).toBe('BY');
    expect(text(document.body)).toContain('Bruttorendite 9,00 %');
  });
});

describe('Kalkulator: Hilfestufe und Herkunft', () => {
  const LERN = 'Der Mieter zahlt diesen Teil nicht mit.';
  const STANDARD = 'Nettokaltmiete laut Mietvertrag';

  it('Wechsel der Hilfestufe ändert die sichtbaren Hinweise', () => {
    const { container, rerender } = render(<Kalkulator hilfe={1} />);
    expect(text(container)).toContain(LERN);
    expect(text(container)).toContain(STANDARD);
    rerender(<Kalkulator hilfe={2} />);
    expect(text(container)).not.toContain(LERN);
    expect(text(container)).toContain(STANDARD);
    expect(text(container)).toContain('Rechne eine Wohnung');
    rerender(<Kalkulator hilfe={3} />);
    expect(text(container)).not.toContain(STANDARD);
    expect(text(container)).not.toContain('Rechne eine Wohnung');
  });

  it('zeigt die Herkunft vorbelegter Felder, auch im Profi-Modus', () => {
    const { container } = render(
      <Kalkulator
        herkunft={{ miete: 'geprüft, Unterlagen 03/2027', land: 'aus der Region Teststadt' }}
        hilfe={3}
      />,
    );
    expect(text(container)).toContain('Herkunft: geprüft, Unterlagen 03/2027');
    expect(text(container)).toContain('Herkunft: aus der Region Teststadt');
  });
});
