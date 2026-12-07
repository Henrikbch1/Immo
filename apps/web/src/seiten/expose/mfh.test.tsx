// @vitest-environment jsdom
import { aktiveAngebotIds, spielerSicht } from '@immo/sim-core';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MPB_GILT, reichesSpiel, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { geprueftAnzahl, merkmaleFuer, wissensZeilen } from './ansicht.ts';
import { EinheitenListe } from './EinheitenListe.tsx';

afterEach(cleanup);

const welt = weltMit(MPB_GILT);
const s = reichesSpiel(welt);
const haus = aktiveAngebotIds(s, 'R01')
  .map((id) => spielerSicht(s, id))
  .find((a) => a.objektart === 'MFH');

describe('Exposé Mehrfamilienhaus', () => {
  it('ohne Eigentümergemeinschaft: kein Merkmal Sonderumlage', () => {
    expect(merkmaleFuer('MFH')).not.toContain('WEG');
    expect(merkmaleFuer('ETW')).toContain('WEG');
    const zeilen = wissensZeilen(haus as never, 1);
    expect(zeilen.some((z) => z.merkmal === 'WEG')).toBe(false);
    expect(zeilen[0]?.name).toBe('Wohnfläche des ganzen Hauses');
    expect(geprueftAnzahl(haus as never).gesamt).toBe(zeilen.length);
  });

  it('Einheitenliste: Miete laut Exposé, Prüfstand unbekannt bis zu den Unterlagen', () => {
    render(<EinheitenListe einheiten={haus?.einheiten as never} />);
    const tabelle = screen.getByRole('table');
    const n = haus?.einheiten?.length ?? 0;
    expect(within(tabelle).getAllByRole('rowheader')).toHaveLength(n);
    expect(within(tabelle).getAllByText('unbekannt, Unterlagen prüfen')).toHaveLength(n);
    expect(screen.getByText(/bisher 0 von/)).toBeTruthy();
  });

  it('Einheitenliste: geprüfte Einheit zeigt Miete und Rückstand', () => {
    const einheiten = [
      {
        nr: 1,
        flaecheM2x100: 6000,
        exposeMieteCent: 60000,
        geprueft: { istMieteCent: 58000, rueckstandCent: 120000 },
      },
      { nr: 2, flaecheM2x100: 5000, exposeMieteCent: 0, geprueft: { istMieteCent: 0, rueckstandCent: 0 } },
    ] as never;
    render(<EinheitenListe einheiten={einheiten} />);
    expect(screen.getByText(/laut Mietvertrag/)).toBeTruthy();
    expect(screen.getByText(/^Rückstand/)).toBeTruthy();
    expect(screen.getByText('laut Unterlagen leer')).toBeTruthy();
    expect(screen.getByText('leer')).toBeTruthy();
  });
});
