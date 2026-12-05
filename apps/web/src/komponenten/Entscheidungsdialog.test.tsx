// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { type DialogOption, Entscheidungsdialog } from './Entscheidungsdialog.tsx';

beforeAll(() => {
  // jsdom kennt showModal und close nicht.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(cleanup);

const OPTIONEN: DialogOption[] = [
  {
    id: 'a',
    titel: 'Besichtigung',
    einmalkosten: '50 €',
    zeit: 'fertig im Mai 2027',
    risiko: 'Kosten bleiben gebucht.',
    knopf: 'Besichtigung buchen für 50 €',
  },
  {
    id: 'b',
    titel: 'Unterlagen',
    einmalkosten: '150 €',
    knopf: 'Unterlagen anfordern für 150 €',
    gesperrt: 'Dafür reicht dein Konto nicht.',
  },
];

function zeige(props: Partial<Parameters<typeof Entscheidungsdialog>[0]> = {}) {
  const onWaehlen = vi.fn();
  render(
    <Entscheidungsdialog
      offen
      onSchliessen={() => {}}
      titel="Wie willst du prüfen?"
      kopf="Kontostand 1.000 €"
      kontext="Jeder Schritt kostet Geld."
      optionen={OPTIONEN}
      standardfolge="Ohne Prüfung kennst du nur das Exposé."
      onWaehlen={onWaehlen}
      {...props}
    />,
  );
  return { onWaehlen, dialog: screen.getByRole('dialog') };
}

describe('Entscheidungsdialog (O-04)', () => {
  it('Optionen als Radiogruppe; ohne Wahl ist der Primärknopf deaktiviert und nennt den Grund (AK-O04-5)', () => {
    const { dialog, onWaehlen } = zeige();
    expect(within(dialog).getAllByRole('radio')).toHaveLength(2);
    const knopf = within(dialog).getByRole('button', { name: 'Entscheiden' });
    expect(knopf.getAttribute('aria-disabled')).toBe('true');
    expect(within(dialog).getByText('Wähle eine Option.')).toBeTruthy();
    fireEvent.click(knopf);
    expect(onWaehlen).not.toHaveBeenCalled();
  });

  it('Kosten, Zeit, Risiko und Standardfolge sind sichtbar (AK-O04-1, -3); Knopf nennt Handlung und Betrag (AK-O04-4)', () => {
    const { dialog, onWaehlen } = zeige({ vorauswahl: 'a' });
    const t = dialog.textContent ?? '';
    expect(t).toContain('Einmalig: 50 €');
    expect(t).toContain('Zeit: fertig im Mai 2027');
    expect(t).toContain('Risiko: Kosten bleiben gebucht.');
    expect(t).toContain('Ohne Entscheidung: Ohne Prüfung kennst du nur das Exposé.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Besichtigung buchen für 50 €' }));
    expect(onWaehlen).toHaveBeenCalledWith('a', '');
  });

  it('eine gesperrte Option lässt sich wählen, der Knopf bleibt aber deaktiviert mit Grund', () => {
    const { dialog, onWaehlen } = zeige();
    fireEvent.click(within(dialog).getByRole('radio', { name: /Unterlagen/ }));
    const knopf = within(dialog).getByRole('button', { name: 'Unterlagen anfordern für 150 €' });
    expect(knopf.getAttribute('aria-disabled')).toBe('true');
    expect(within(dialog).getByText('Dafür reicht dein Konto nicht.')).toBeTruthy();
    fireEvent.click(knopf);
    expect(onWaehlen).not.toHaveBeenCalled();
  });

  it('Fehler der Ausführung erscheint als Alarm', () => {
    const { dialog } = zeige({ fehler: 'Das Angebot ist nicht mehr verfügbar.' });
    expect(within(dialog).getByRole('alert').textContent).toBe('Das Angebot ist nicht mehr verfügbar.');
  });
});
