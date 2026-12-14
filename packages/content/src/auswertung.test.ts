import { describe, expect, it } from 'vitest';
import { AUSWERTUNGEN, AuswertungFehler, auswertungFuer, ladeAuswertungen } from './auswertung.ts';

describe('Auswertungen der historischen Szenarien (Z19 T5)', () => {
  it('H2 und H4 sind geladen, jede Lehre mit Quelle, Lernziele wie im Szenario', () => {
    expect(AUSWERTUNGEN.map((a) => a.szenario)).toEqual(['h2-niedrigzins', 'h4-zinswende']);
    for (const a of AUSWERTUNGEN) for (const l of a.lehren) expect(l.quellen.length).toBeGreaterThan(0);
    expect(auswertungFuer('h4-zinswende')?.lernziele.map((z) => z.id)).toEqual([
      'ZINS_LANG_FEST',
      'ERWERB_IN_DER_WENDE',
    ]);
  });

  it('Folge 701 ist als Quelle mit Kapitel genannt, Zahlen kommen aus den Bundesbank-Reihen', () => {
    const quellen = AUSWERTUNGEN.flatMap((a) => a.lehren.flatMap((l) => l.quellen)).join(' ');
    expect(quellen).toContain('Folge 701');
    expect(quellen).toContain('SUD119');
  });

  it('Textregeln und falsche Lernziele werden gemeldet', () => {
    const h4 = auswertungFuer('h4-zinswende');
    const kaputt = { ...h4, phase: `${h4?.phase} Das gilt – meistens.` };
    expect(() => ladeAuswertungen([kaputt])).toThrow(AuswertungFehler);
    const falsch = { ...h4, lernziele: h4?.lernziele.slice(0, 1) };
    expect(() => ladeAuswertungen([falsch])).toThrow(/Lernziele passen nicht/);
  });
});
