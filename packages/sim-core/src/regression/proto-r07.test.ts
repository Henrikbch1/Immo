/**
 * R-07 (02 §3.1): „Unbegrenzte kostenlose Sondertilgung“. Im Prototyp ließ sich das ganze Darlehen jederzeit ohne Kosten
 * zurückzahlen. Jetzt: je Darlehensjahr nur das Recht (5 %) kostenlos, jeder Euro darüber kostet Vorfälligkeitsentschädigung,
 * und das Recht erneuert sich erst am Stichtag (B05).
 */
import { describe, expect, it } from 'vitest';
import type { Darlehen } from '../bank/typen.ts';
import { eur } from '../kern/geld.ts';
import { monate, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';

const WELT = weltMit();

describe('R-07: Sondertilgung ist nicht unbegrenzt kostenlos', () => {
  it('jeder Betrag über dem Jahresrecht kostet Entschädigung, das Recht erneuert sich am Stichtag', () => {
    const s0 = standMitDarlehen(WELT, 6);
    const kosten = (s: typeof s0, x: typeof s0) =>
      x.journal
        .slice(s.journal.length)
        .filter((b) => b.art === 'ZINS_DARLEHEN')
        .reduce((a, b) => a - b.betragCent, 0);
    // Zuerst nur das Recht: kostenlos.
    const s1 = tue(s0, WELT, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(7_500) });
    expect(kosten(s0, s1)).toBe(0);
    // Ein weiterer Betrag im selben Jahr: kostet.
    const s2 = tue(s1, WELT, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(5_000) });
    expect(kosten(s1, s2)).toBeGreaterThan(0);
    // Am Stichtag (Jahrestag der Auszahlung) ist das Recht wieder da.
    const auszahlung = (s2.darlehen.L1 as Darlehen).auszahlung as number;
    const bis = auszahlung + 12 - s2.uhr.monat;
    const s3 = monate(s2, WELT, bis);
    expect(s3.uhr.monat).toBe(auszahlung + 12);
    expect((s3.darlehen.L1 as Darlehen).stGenutztCent ?? 0).toBe(0);
    const s4 = tue(s3, WELT, { typ: 'sondertilgungVormerken', darlehenId: 'L1', betragCent: eur(7_000) });
    expect(kosten(s3, s4)).toBe(0);
  });
});
