/** Testhilfe: Spielstand im Januar nach dem ersten vollen Mietjahr, die Abrechnung 2027 liegt als Aufgabe vor. */
import { jahrVon, monatVon, type Spielstand } from '@immo/sim-core';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { mitBestandsmieter, TEST_WELT } from '../vermietung/testHilfe.ts';

export { TEST_WELT };

export function imJanuar(): Spielstand {
  let s = mitBestandsmieter();
  for (let i = 0; i < 14 && !(monatVon(s.uhr.monat) === 1 && jahrVon(s.uhr.monat) > 2027); i++) {
    s = monate(s, TEST_WELT, 1);
  }
  return s;
}
