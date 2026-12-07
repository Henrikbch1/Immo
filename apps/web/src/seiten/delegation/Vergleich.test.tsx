// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { RollenZeile } from './ansicht.ts';
import { Vergleich } from './Vergleich.tsx';

afterEach(cleanup);

const zeile = (id: RollenZeile['id'], gilt: boolean): RollenZeile => ({
  id,
  titel: id === 'SELBST' ? 'Selbst machen' : id === 'SEV' ? 'Sondereigentumsverwaltung' : 'Hausverwaltung',
  aufgaben: ['Mahnwesen'],
  apBedarf: 2,
  honorarCent: 0,
  honorarText: 'kein Honorar',
  fehlerRateText: '2 % je Position',
  apFreiDelta: gilt ? null : 1,
  gilt,
});

describe('Vergleich der Verwaltung', () => {
  it('ohne Vertrag gibt es je Rolle einen Knopf, in Karten und Tabelle', () => {
    render(
      <Vergleich zeilen={[zeile('SELBST', true), zeile('HAUSVERWALTUNG', false)]} onWaehlen={() => {}} />,
    );
    expect(screen.getAllByRole('button', { name: /Hausverwaltung beauftragen/ })).toHaveLength(2);
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('mit laufendem Vertrag kein Beauftragen-Knopf, sondern der Hinweis auf die Kündigung', () => {
    render(
      <Vergleich
        zeilen={[zeile('SELBST', false), zeile('SEV', true), zeile('HAUSVERWALTUNG', false)]}
        vertragLaeuft
        onWaehlen={() => {}}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getAllByText(/erst nach der Kündigung/)).toHaveLength(2);
  });
});
