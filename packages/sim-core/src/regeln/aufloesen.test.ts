import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { monthIndex } from '../kern/kalender.ts';
import { regelAufloesen } from './aufloesen.ts';
import type { RegelStatisch } from './typen.ts';

const M = (j: number, m: number) => monthIndex(j, m);

function regel(teil: Partial<RegelStatisch> & { id: string }): RegelStatisch {
  return {
    thema: 'kappungsgrenze',
    arsPraefixe: ['04'],
    wert: 1_500,
    einheit: 'bp',
    gueltigAb: M(2024, 1),
    prio: 0,
    quelle: 'Testquelle',
    status: 'BELEGT',
    stand: '2026-12-01',
    ...teil,
  };
}

const BUND = regel({ id: 'bund', arsPraefixe: [''], wert: 2_000, gueltigAb: M(1900, 1) });

describe('Regelauflöser (INV-28)', () => {
  const t = M(2026, 12);

  it('längstes ARS-Präfix vor prio vor jüngstem gueltigAb', () => {
    const land = regel({ id: 'land', arsPraefixe: ['04'], wert: 1, prio: 9 });
    const stadt = regel({ id: 'stadt', arsPraefixe: ['04011'], wert: 2, prio: 0 });
    expect(regelAufloesen([land, stadt], [], 'kappungsgrenze', '040110000000', t).regelId).toBe('stadt');
    const a = regel({ id: 'a', wert: 3, prio: 1 });
    const b = regel({ id: 'b', wert: 4, prio: 2 });
    expect(regelAufloesen([a, b], [], 'kappungsgrenze', '040110000000', t).regelId).toBe('b');
    const alt = regel({ id: 'alt', gueltigAb: M(2024, 1) });
    const neu = regel({ id: 'neu', gueltigAb: M(2025, 6) });
    expect(regelAufloesen([alt, neu], [], 'kappungsgrenze', '040110000000', t).regelId).toBe('neu');
  });

  it('gueltigAb wirkt ab t, gueltigBis ist exklusiv', () => {
    const r = regel({ id: 'r', gueltigAb: M(2026, 12), gueltigBis: M(2027, 3) });
    const lauf = (m: ReturnType<typeof M>) =>
      regelAufloesen([r], [BUND], 'kappungsgrenze', '04011', m).herkunft;
    expect(lauf(M(2026, 11))).toBe('BUND');
    expect(lauf(M(2026, 12))).toBe('REGION');
    expect(lauf(M(2027, 2))).toBe('REGION');
    expect(lauf(M(2027, 3))).toBe('BUND');
  });

  it('ohne Treffer: Bundesregel, sonst Parameter-Default (Kappung BELEGT, sonst GESCHÄTZT)', () => {
    const b = regelAufloesen([], [BUND], 'kappungsgrenze', '03401', t);
    expect(b).toMatchObject({ herkunft: 'BUND', wert: 2_000, regelId: 'bund' });
    const d = regelAufloesen([], [], 'kappungsgrenze', '03401', t);
    expect(d).toMatchObject({
      herkunft: 'DEFAULT',
      wert: 2_000,
      status: 'BELEGT',
      paramRef: 'rules.default.kappungsgrenze',
    });
    expect(regelAufloesen([], [], 'mietpreisbremse', '03401', t)).toMatchObject({
      wert: 0,
      einheit: 'flag',
      status: 'GESCHÄTZT',
    });
  });

  it('anderes Thema und fremdes Präfix treffen nicht; Konflikt steht in der Erklärung', () => {
    const r = regel({ id: 'hb', konflikt: 'Datum 06.08. oder 16.08.2024' });
    expect(regelAufloesen([r], [], 'mietpreisbremse', '04011', t).herkunft).toBe('DEFAULT');
    expect(regelAufloesen([r], [], 'kappungsgrenze', '03401', t).herkunft).toBe('DEFAULT');
    const hit = regelAufloesen([r], [], 'kappungsgrenze', '04011', t);
    expect(hit.konflikt).toBe('Datum 06.08. oder 16.08.2024');
    expect(hit.erklaerung).toContain('Konflikt');
    expect(hit.erklaerung).toContain('Testquelle');
  });

  it('Property: Ergebnis hängt nicht von der Reihenfolge der Liste ab', () => {
    const arb = fc.record({
      id: fc.string({ minLength: 1, maxLength: 3 }),
      arsPraefixe: fc.constantFrom(['04'], ['0401'], ['04011'], ['03'], ['']),
      wert: fc.integer({ min: 0, max: 3_000 }),
      prio: fc.integer({ min: 0, max: 2 }),
      gueltigAb: fc.integer({ min: 300, max: 330 }),
    });
    fc.assert(
      fc.property(fc.array(arb, { maxLength: 8 }), fc.integer({ min: 300, max: 335 }), (liste, st) => {
        const regeln = liste.map((x) => regel({ ...x, gueltigAb: x.gueltigAb as ReturnType<typeof M> }));
        const eindeutig = regeln.filter((r, i) => regeln.findIndex((q) => q.id === r.id) === i);
        const vorwaerts = regelAufloesen(
          eindeutig,
          [BUND],
          'kappungsgrenze',
          '040110000000',
          st as ReturnType<typeof M>,
        );
        const rueck = regelAufloesen(
          [...eindeutig].reverse(),
          [BUND],
          'kappungsgrenze',
          '040110000000',
          st as ReturnType<typeof M>,
        );
        expect(rueck).toEqual(vorwaerts);
      }),
    );
  });
});
