import { describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import type { RegelStatisch } from '../regeln/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { bremen, MPB_GILT, monate, startMitObjekt } from '../testhelfer/bestand.ts';
import { baueWelt } from '../welt/typen.ts';
import { grenzBegruendung, pruefeStaffel } from './mietpreisbremse.ts';
import { mietgrenze, pruefeMiete } from './select.ts';
import type { Einheit } from './typen.ts';

const mpb = (): RegelStatisch => ({
  id: 'hb-mietpreisbremse',
  thema: 'mietpreisbremse',
  arsPraefixe: [bremen().ars],
  wert: 1,
  einheit: 'flag',
  gueltigAb: monthIndex(2025, 12),
  gueltigBis: monthIndex(2030, 1),
  prio: 0,
  quelle: 'Bremer Mieterschutzverordnung (Test)',
  status: 'ABGELEITET',
  stand: '2026-11-27',
});
const WELT = baueWelt([bremen(MPB_GILT)], { regeln: [mpb()] });
const OHNE = baueWelt([{ ...bremen(MPB_GILT), ars: '03401' }], { regeln: [mpb()] });

const start = (welt = WELT): Spielstand => startMitObjekt(welt);

describe('Mietgrenze aus dem Regelauflöser (Z9)', () => {
  it('Bremen: Bremse gilt im Gültigkeitszeitraum, mit Quelle und Stand; Delmenhorst ohne Bremse', () => {
    const s = start();
    const g = mietgrenze(s, WELT, 'E1');
    expect(g).toMatchObject({ regel: 'MIETPREISBREMSE', stand: '2026-11-27' });
    expect(g.quelle).toContain('Mieterschutzverordnung');
    expect(g.grenzeCent).toBe(Math.round(g.vergleichsmieteCent * 1.1));
    const dm = mietgrenze(startMitObjekt(OHNE), OHNE, 'E1');
    expect(dm).toMatchObject({ regel: 'KEINE', grenzeCent: null });
    expect(grenzBegruendung(dm)).toBe('KEINE_BREMSE');
  });

  it('nach dem Ende der Verordnung (Spielmonat) gilt keine Bremse mehr', () => {
    const s = start();
    const spaet: Spielstand = { ...s, uhr: { ...s.uhr, monat: monthIndex(2030, 1) } };
    expect(mietgrenze(spaet, WELT, 'E1').regel).toBe('KEINE');
    const vor: Spielstand = { ...s, uhr: { ...s.uhr, monat: monthIndex(2029, 12) } };
    expect(mietgrenze(vor, WELT, 'E1').regel).toBe('MIETPREISBREMSE');
  });

  it('Ausnahmen: erste Vermietung nach umfassender Modernisierung, höhere Vormiete', () => {
    const s = start();
    const e = s.einheiten.E1 as Einheit;
    const modern = {
      ...s,
      einheiten: { ...s.einheiten, E1: { ...e, ersteVermietungNachModernisierung: true } },
    };
    expect(mietgrenze(modern, WELT, 'E1')).toMatchObject({
      regel: 'KEINE',
      ausnahme: 'MODERNISIERUNG',
      grenzeCent: null,
    });
    expect(grenzBegruendung(mietgrenze(modern, WELT, 'E1'))).toBe('MODERNISIERUNG');
    const hoch = { ...s, einheiten: { ...s.einheiten, E1: { ...e, vormieteCent: cents(900_000) } } };
    expect(mietgrenze(hoch, WELT, 'E1')).toMatchObject({ ausnahme: 'VORMIETE', grenzeCent: 900_000 });
  });

  it('Staffel: jede Stufe wird geprüft', () => {
    const g = mietgrenze(start(), WELT, 'E1');
    const grenze = g.grenzeCent as number;
    const ok = pruefeStaffel(g, [cents(grenze - 100), cents(grenze)]);
    expect(ok.verstoss).toBe(false);
    const schlecht = pruefeStaffel(g, [cents(grenze - 100), cents(grenze + 1), cents(grenze)]);
    expect(schlecht.verstoss).toBe(true);
    expect(schlecht.stufen.map((x) => x.ueberGrenze)).toEqual([false, true, false]);
    expect(pruefeStaffel({ grenzeCent: null }, [cents(10_000_000)]).verstoss).toBe(false);
  });

  it('§ 5 WiStrG warnt über der Schwelle, auch wenn die Bremse nicht greift', () => {
    const s = start(OHNE);
    const g = mietgrenze(s, OHNE, 'E1');
    const p = pruefeMiete(s, OHNE, 'E1', cents(Math.round(g.vergleichsmieteCent * 1.25)));
    expect(p).toMatchObject({ ueberGrenze: false, ueberWistrG: true, wirkung: null });
  });

  it('Härte je Schwierigkeit: Block oder Warnung bei Überschreitung der Bremse', () => {
    const s = start();
    const g = mietgrenze(s, WELT, 'E1');
    const zuHoch = cents((g.grenzeCent as number) + 1);
    expect(pruefeMiete(s, WELT, 'E1', zuHoch, 'BLOCK').wirkung).toBe('BLOCK');
    expect(pruefeMiete(s, WELT, 'E1', zuHoch, 'WARNUNG').wirkung).toBe('WARNUNG');
    expect(pruefeMiete(s, WELT, 'E1', cents(g.grenzeCent as number), 'BLOCK').wirkung).toBeNull();
    expect(monate(s, WELT, 0)).toBe(s);
  });
});
