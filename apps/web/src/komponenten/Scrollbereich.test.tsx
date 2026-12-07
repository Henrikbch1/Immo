// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Scrollbereich, ueberlaufVon } from './Scrollbereich.tsx';

afterEach(cleanup);

describe('Scrollbereich', () => {
  it('erkennt, auf welcher Seite Spalten verborgen sind', () => {
    expect(ueberlaufVon({ scrollLeft: 0, scrollWidth: 400, clientWidth: 400 })).toBeNull();
    expect(ueberlaufVon({ scrollLeft: 0, scrollWidth: 401, clientWidth: 400 })).toBeNull();
    expect(ueberlaufVon({ scrollLeft: 0, scrollWidth: 600, clientWidth: 400 })).toBe('rechts');
    expect(ueberlaufVon({ scrollLeft: 100, scrollWidth: 600, clientWidth: 400 })).toBe('beide');
    expect(ueberlaufVon({ scrollLeft: 200, scrollWidth: 600, clientWidth: 400 })).toBe('links');
  });

  it('ist ein benannter, fokussierbarer Bereich ohne Hinweis, solange alles hineinpasst', () => {
    render(
      <Scrollbereich name="Tabelle">
        <table>
          <tbody>
            <tr>
              <td>x</td>
            </tr>
          </tbody>
        </table>
      </Scrollbereich>,
    );
    const r = screen.getByRole('region', { name: 'Tabelle' });
    expect(r.tabIndex).toBe(0);
    expect(screen.queryByText(/Weitere Spalten/)).toBeNull();
  });
});
