// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NeubauAfa } from './NeubauAfa.tsx';

afterEach(cleanup);

const text = (el: Element) => (el.textContent ?? '').replace(/[  ]/g, ' ');

describe('Rechner Neubau-AfA', () => {
  it('Jahr 1 degressiv 20.000 € und Sonder-AfA 16.000 €, Wechselhinweis', () => {
    const { container } = render(<NeubauAfa />);
    expect(screen.getByRole('button', { name: /AfA im ersten Jahr: 20.000\s€/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sonder-AfA je Jahr: 16.000\s€/ })).toBeTruthy();
    expect(text(container)).toContain('Der Wechsel zur linearen AfA lohnt sich ab dem');
    expect(text(container)).not.toMatch(/[–—]/);
  });

  it('über der Baukostengrenze entfällt die Sonder-AfA mit Hinweis', () => {
    render(<NeubauAfa />);
    fireEvent.change(screen.getByLabelText('Baukosten des Gebäudes'), { target: { value: '500.000' } });
    expect(screen.getByRole('alert').textContent).toContain('Eine Sonder-AfA gibt es dann');
    expect(screen.getByRole('button', { name: /Sonder-AfA je Jahr: 0\s€/ })).toBeTruthy();
  });
});
