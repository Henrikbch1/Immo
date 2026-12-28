import { KernFunktion, LEKTIONEN } from '@immo/content';
import { describe, expect, it } from 'vitest';
import { reglerSpanne, setzeFeld, startFall } from '../seiten/lektion/ansicht.ts';
import { BEISPIEL_FALL, fallWert, rechne } from './rechnungen.ts';

describe('Rechnungen der Lektionen (Z20 T3)', () => {
  it('jede Kernfunktion rechnet das Beispiel mit Zeilen und erklärbaren Kennzahlen', () => {
    for (const f of KernFunktion.options) {
      const r = rechne(f, BEISPIEL_FALL);
      expect(r.zeilen.length, f).toBeGreaterThan(0);
      for (const z of r.zeilen) {
        expect(z.wert, `${f} ${z.titel}`).not.toMatch(/NaN|undefined|Infinity/);
        if (z.schluessel) expect(r.kennzahlen[z.schluessel], `${f} ${z.schluessel}`).toBeDefined();
      }
    }
  });

  it('Bierdeckel am Beispiel: 9.000 € Jahresmiete, 4,5 % brutto, Faktor 22,2', () => {
    const r = rechne('BIERDECKEL', BEISPIEL_FALL);
    expect(r.zeilen.map((z) => z.wert)).toEqual(['9.000 €', '4,5 %', '22,2']);
  });

  it('Privat oder GmbH am Beispiel: GmbH zahlt 4.273 € Steuern, 22.727 € bleiben in der GmbH', () => {
    const r = rechne('RECHTSFORM', BEISPIEL_FALL);
    const wert = (t: string) => r.zeilen.find((z) => z.titel === t)?.wert;
    expect(wert('Steuern der GmbH')).toBe('4.273\u00a0€');
    expect(wert('Bleibt in der GmbH')).toBe('22.727\u00a0€');
  });

  it('jede Rechnung jeder Lektion läuft auch an den Rändern aller Regler', () => {
    for (const l of LEKTIONEN) {
      const regler = l.schritte.filter((s) => s.art === 'REGLER');
      const rechnungen = l.schritte.filter((s) => s.art === 'RECHNUNG');
      for (const ende of [0, 1] as const) {
        let fall = startFall(l);
        for (const s of regler) fall = setzeFeld(fall, s.feld, s.spanne[ende]);
        for (const s of rechnungen) {
          const r = rechne(s.funktion, fall);
          for (const z of r.zeilen)
            expect(z.wert, `${l.id} ${z.titel}`).not.toMatch(/NaN|undefined|Infinity/);
        }
      }
    }
  });

  it('die Spanne eines Reglers schließt den eigenen Wert ein und bleibt sonst, wie sie ist', () => {
    const s = { spanne: [200_000, 240_000] as [number, number], schritt: 2_000 };
    expect(reglerSpanne(s, 220_000)).toEqual([200_000, 240_000]);
    expect(reglerSpanne(s, 95_000)).toEqual([84_000, 240_000]);
    expect(reglerSpanne(s, 500_000)).toEqual([200_000, 550_000]);
  });

  it('formatiert Fallwerte mit Einheit', () => {
    expect(fallWert('kaufpreis', 200_000)).toBe('200.000\u00a0€');
    expect(fallWert('flaeche', 65)).toBe('65\u00a0m²');
    expect(fallWert('zinsBp', 350)).toContain('%');
  });
});
