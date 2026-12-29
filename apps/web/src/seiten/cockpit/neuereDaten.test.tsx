// @vitest-environment jsdom
import { monatsSchritt, neuesSpiel } from '@immo/sim-core';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import { NeuereDaten } from './NeuereDaten.tsx';

afterEach(cleanup);
const HINWEIS = /Das Spiel wurde aktualisiert/;

describe('Hinweis auf neuere Daten (ZQ2 T8)', () => {
  const welt = weltDerApp();
  const stand = neuesSpiel({ profilId: 'S1', seed: 'ab12', welt });

  it('schweigt bei gleicher Welt und bei Ständen ohne Welt', () => {
    render(<NeuereDaten stand={stand} />);
    render(<NeuereDaten stand={{ ...stand, meta: { ...stand.meta, weltHash: null } }} />);
    expect(screen.queryByText(HINWEIS)).toBeNull();
  });

  it('meldet sich bei einem älteren Stand, bis der nächste Monat gerechnet ist', () => {
    const alt = { ...stand, meta: { ...stand.meta, weltHash: 'alt' } };
    const { rerender } = render(<NeuereDaten stand={alt} />);
    expect(screen.getByText(HINWEIS)).toBeTruthy();
    rerender(<NeuereDaten stand={monatsSchritt(alt, welt)} />);
    expect(screen.queryByText(HINWEIS)).toBeNull();
  });
});
