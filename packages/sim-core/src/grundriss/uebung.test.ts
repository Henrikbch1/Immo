import { describe, expect, it } from 'vitest';
import { pw } from '../parameter/parameter.ts';
import { beispielBild, sucheRaeume, uebungspaar } from './uebung.ts';

describe('Übungen am Grundriss', () => {
  it('liefert je Runde ein deutliches Paar mit gleicher Fläche, und dieselbe Runde immer gleich', () => {
    const seiten = new Set<string>();
    const flaechen = new Set<number>();
    for (let runde = 0; runde < 30; runde++) {
      const p = uebungspaar('test', runde);
      const d = p.a.schnitt.punkte - p.b.schnitt.punkte;
      expect(Math.abs(d), `Runde ${runde}`).toBeGreaterThanOrEqual(pw('grundriss.uebung.abstand'));
      expect(p.besser).toBe(d > 0 ? 'A' : 'B');
      seiten.add(p.besser);
      flaechen.add(p.flaecheM2x100);
    }
    expect(seiten.size).toBe(2);
    expect(flaechen.size).toBeGreaterThan(15);
    expect(uebungspaar('test', 3)).toEqual(uebungspaar('test', 3));
  }, 30_000);

  it('findet gefangene, dunkle und schmale Zimmer dort, wo die Bewertung sie auch nennt', () => {
    for (let i = 0; i < 14; i++) {
      const { grundriss, schnitt } = beispielBild({ id: `p${i}`, flaecheM2x100: 8_600, baujahr: 1908 });
      const m = (c: string) => schnitt.merkmale.find((x) => x.code === c)?.werte ?? {};
      expect(sucheRaeume(grundriss, 'GEFANGEN')).toHaveLength(Number(m('WEGE').gefangen));
      expect(sucheRaeume(grundriss, 'DUNKEL')).toHaveLength(Number(m('LICHT').dunkel));
      if (m('FORM').grund === 'LANG' && Number(m('FORM').verhaeltnis) >= pw('grundriss.form.verhaeltnis'))
        expect(sucheRaeume(grundriss, 'SCHLAUCH')).toContain(m('FORM').raum);
    }
  });
});
