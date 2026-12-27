import { describe, expect, it } from 'vitest';
import { abstandBp, angebotsAufgabe } from './angebotsUebung.ts';

const runden = Array.from({ length: 300 }, (_, i) => angebotsAufgabe('5eed', i + 1));

describe('Übung Angebote vergleichen', () => {
  it('ist zu gleichem Seed gleich und hat immer genau ein Nettoangebot und eine Lücke, nie im selben Angebot', () => {
    expect(angebotsAufgabe('5eed', 7)).toEqual(angebotsAufgabe('5eed', 7));
    for (const a of runden) {
      expect(a.angebote.filter((x) => x.netto)).toHaveLength(1);
      expect(a.angebote.filter((x) => x.fehlt)).toHaveLength(1);
      expect(a.angebote.some((x) => x.netto && x.fehlt)).toBe(false);
    }
  });

  it('Vergleichspreis = Endsumme + Umsatzsteuer + fehlende Position, alles in vollen Euro', () => {
    for (const a of runden)
      for (const x of a.angebote) {
        const summe = Object.values(x.positionen).reduce<number>((s, c) => s + (c ?? 0), 0);
        expect(x.gedrucktCent).toBe(summe);
        expect(x.umsatzsteuerCent).toBe(x.netto ? (summe * 19) / 100 : 0);
        expect(x.vergleichCent).toBe(summe + x.umsatzsteuerCent + (x.fehlt?.cent ?? 0));
        expect(x.vergleichCent % 100).toBe(0);
      }
  });

  it('die Lösung ist eindeutig, jedes Angebot gewinnt mal, und die kleinste Endsumme täuscht oft, aber nicht immer', () => {
    let taeuscht = 0;
    const siege = [0, 0, 0];
    for (const a of runden) {
      expect(abstandBp(a)).toBeGreaterThanOrEqual(300);
      siege[a.richtig] = (siege[a.richtig] ?? 0) + 1;
      const gedruckt = a.angebote.map((x) => x.gedrucktCent as number);
      if (gedruckt.indexOf(Math.min(...gedruckt)) !== a.richtig) taeuscht++;
    }
    expect(Math.min(...siege)).toBeGreaterThan(50);
    expect(taeuscht).toBeGreaterThan(90);
    expect(taeuscht).toBeLessThan(270);
  });
});
