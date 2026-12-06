import type { Mietgrenze } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { mietbandText } from './Mietband.tsx';
import { grenzeText, herkunftText } from './texte.ts';

const BREMSE: Mietgrenze = {
  vergleichsmieteCent: 60_000 as never,
  grenzeCent: 66_000 as never,
  regel: 'MIETPREISBREMSE',
  stand: '2025-12-01',
  quelle: 'Bremische Mietenbegrenzungsverordnung',
  konflikt: 'Datum der Verordnung strittig',
};

describe('Mietband und Herkunft (S-23)', () => {
  it('Satz nennt Vergleichsmiete geschätzt, Grenze und eine Miete über der Grenze', () => {
    const t = mietbandText(BREMSE, 70_000);
    expect(t).toContain('geschätzt');
    expect(t).toContain('Grenze der Mietpreisbremse');
    expect(t).toContain('über der Grenze');
    expect(mietbandText(BREMSE, 62_000)).not.toContain('über der Grenze');
  });

  it('ohne Bremse: keine Grenze im Band', () => {
    const keine: Mietgrenze = {
      vergleichsmieteCent: 60_000 as never,
      grenzeCent: null,
      regel: 'KEINE',
      stand: '2025-12-01',
    };
    expect(mietbandText(keine, null)).toContain('keine Grenze');
    expect(herkunftText(keine)).toBeNull();
  });

  it('Herkunft nennt Quelle und Stand; Modernisierung ist begründet ausgenommen', () => {
    expect(herkunftText(BREMSE)).toContain('Bremische Mietenbegrenzungsverordnung');
    expect(herkunftText(BREMSE)).toContain('Dezember 2025');
    expect(
      grenzeText({ ...BREMSE, regel: 'KEINE', grenzeCent: null, ausnahme: 'MODERNISIERUNG' }, 'Bremen'),
    ).toContain('umfassenden Modernisierung');
  });
});
