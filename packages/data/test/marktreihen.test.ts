import { describe, expect, it } from 'vitest';
import { MARKTREIHEN, marktreihenStand } from '../src/marktreihen.ts';
import { ladeMarktReihe, MarktReihenFehler } from '../src/marktreihenPruefung.ts';
import { POLITIK } from '../src/politik.ts';
import { Politik } from '../src/politikPruefung.ts';

describe('Marktreihen (Z19 T1)', () => {
  it('jede Datei erfüllt den Vertrag, die geprüfte Fassung ist genau die, die die App lädt', () => {
    for (const r of Object.values(MARKTREIHEN)) expect(ladeMarktReihe(r)).toEqual(r);
  });

  it('alle vier Reihen mit Quelle, Stand, Lizenz und Status BELEGT', () => {
    for (const r of Object.values(MARKTREIHEN)) {
      expect(r.status).toBe('BELEGT');
      expect(r.quelle.url).toContain('api.statistiken.bundesbank.de');
      expect(r.quelle.lizenz.length).toBeGreaterThan(10);
      expect(r.punkte.length).toBeGreaterThan(50);
    }
    expect(MARKTREIHEN.preis.frequenz).toBe('quartal');
    expect(MARKTREIHEN.bauzins10.einheit).toBe('bp');
  });

  it('deckt die Szenarien H2 (ab 2011 für die Jahresrate) und H4 (bis Ende 2025) ab', () => {
    const p = (id: keyof typeof MARKTREIHEN) => MARKTREIHEN[id].punkte.map(([x]) => x);
    expect(p('bauzins10')[0]).toBe('2003-01');
    expect(p('vpi')).toContain('2011-01');
    expect(p('preis')).toContain('2025-Q4');
    expect(marktreihenStand()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('Kontrollwerte der Zinswende (SUD119): Juli 2021 1,34 %, Dezember 2022 3,55 %', () => {
    const zins = Object.fromEntries(MARKTREIHEN.bauzins10.punkte);
    expect(zins['2021-07']).toBe(134);
    expect(zins['2022-12']).toBe(355);
  });

  it('lehnt falsche Perioden und unsortierte Punkte ab', () => {
    const roh = {
      ...MARKTREIHEN.vpi,
      punkte: [
        ['2021-02', 1],
        ['2021-01', 2],
      ],
    };
    expect(() => ladeMarktReihe(roh)).toThrow(MarktReihenFehler);
    expect(() => ladeMarktReihe({ ...MARKTREIHEN.preis, punkte: [['2021-01', 1]] })).toThrow(/passt nicht/);
  });
});

describe('Politik-Ereignisse (Z19 T4)', () => {
  it('Katalog geprüft: Phasen in Reihenfolge, jede mit Quelle', () => {
    expect(POLITIK.map((p) => Politik.parse(p))).toEqual(POLITIK);
    expect(POLITIK.map((p) => p.id)).toContain('grest-nw-2015');
    for (const p of POLITIK) for (const ph of p.phasen) expect(ph.quelle.length).toBeGreaterThan(5);
  });

  it('eine Ankündigung darf keinen Beschluss behaupten, Phasen nicht rückwärts', () => {
    const basis = POLITIK[0] as Politik;
    const ank = {
      phase: 'ANKUENDIGUNG',
      monat: '2014-01',
      text: 'Das Land hat die Steuer beschlossen.',
      quelle: 'Test Quelle',
      status: 'BELEGT',
    };
    expect(Politik.safeParse({ ...basis, phasen: [ank] }).success).toBe(false);
    expect(Politik.safeParse({ ...basis, phasen: [...basis.phasen].reverse() }).success).toBe(false);
  });
});
