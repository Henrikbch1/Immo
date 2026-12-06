/** Testhilfe für Einheit und Assistent: vermietete Wohnung in Bremen (Kappung 15 %) oder ohne Regel (Rückfall 20 %). */
import { baueWelt, monthIndex, type RegelStatisch, type Spielstand, type Welt } from '@immo/sim-core';
import {
  bremen,
  MPB_GILT,
  monate,
  startMitObjekt,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';

const kappung = (
  id: string,
  praefix: string,
  wert: number,
  ab: ReturnType<typeof monthIndex>,
): RegelStatisch => ({
  id,
  thema: 'kappungsgrenze',
  arsPraefixe: [praefix],
  wert,
  einheit: 'bp',
  gueltigAb: ab,
  prio: 0,
  quelle: 'Testquelle § 558 Abs. 3 BGB',
  status: 'BELEGT',
  stand: '2026-12-01',
});

/** Mit Landesregel Bremen 15 %. */
export const WELT_BREMEN: Welt = baueWelt([bremen(MPB_GILT)], {
  regeln: [kappung('hb-kappung', bremen().ars, 1_500, monthIndex(2024, 1))],
  bundesregeln: [kappung('bund-kappung', '', 2_000, monthIndex(2000, 1))],
});
/** Ohne Regel: Rückfallparameter 20 % (GESCHÄTZT). */
export const WELT_OHNE_REGEL: Welt = baueWelt([bremen(MPB_GILT)]);

/** Vermietete Wohnung mit niedriger Miete, ein Jahr nach Mietbeginn (Sperrfristen erfüllt). */
export function vermieteteWohnung(welt: Welt, miete = 20_000): Spielstand {
  const s = startMitObjekt(welt);
  const mv = s.mietvertraege.MV1;
  if (!mv) throw new Error('kein Mietvertrag MV1');
  const m = s.mieter[mv.mieterId];
  if (!m) throw new Error('kein Mieter');
  const x: Spielstand = {
    ...s,
    mieter: { ...s.mieter, [m.id]: { ...m, latent: { ...m.latent, zahlungsneigungBp: 10_000 as never } } },
    mietvertraege: { ...s.mietvertraege, MV1: { ...mv, kaltmieteCent: miete as never } },
  };
  return monate(x, welt, 12);
}
