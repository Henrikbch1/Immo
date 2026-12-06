/**
 * Testhilfe für Vermietungs- und Bestandstests: Spielstand mit gekauftem Objekt und leerer Einheit in einer kleinen
 * Welt mit Mietpreisbremse. Die Kern-Hilfen sind nicht Teil der Paket-Schnittstelle; Tests importieren sie
 * ausdrücklich über den Pfad (nur Tests, nie die App).
 */
import type { Spielstand } from '@immo/sim-core';
import {
  MPB_GILT,
  startMitObjekt,
  weltMit,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';

export const TEST_WELT = weltMit(MPB_GILT);

export function mitBestandsmieter(): Spielstand {
  return startMitObjekt(TEST_WELT);
}

/** Die Einheit wird leer gestellt (wie nach einem Auszug, den es ab Z9 gibt). */
export function mitLeererEinheit(): Spielstand {
  const s = mitBestandsmieter();
  const e = s.einheiten.E1;
  if (!e) throw new Error('keine Einheit E1');
  const { mvId, ...ohneMv } = e;
  const { [mvId as string]: _v, ...mvRest } = s.mietvertraege;
  const { [mvId as string]: _t, ...treuRest } = s.konten.treuhand;
  void _v;
  void _t;
  return {
    ...s,
    einheiten: { ...s.einheiten, E1: { ...ohneMv, status: 'LEER_HERRICHTUNG' } },
    mietvertraege: mvRest,
    konten: { ...s.konten, treuhand: treuRest },
  };
}
