/**
 * Kleine Testwelt für Kern-Tests (Bremen R01 und Bremerhaven R02, Werte wie `region.test.ts`). Nur für Tests,
 * wird nicht aus `index.ts` exportiert.
 */
import { pw } from '../parameter/parameter.ts';
import { baueWelt, type RegionStatisch, type Welt } from './typen.ts';

const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};

const BREMERHAVEN: RegionStatisch = {
  id: 'R02',
  ars: '04012',
  name: 'Bremerhaven',
  land: 'HB',
  lageklasse: 'B',
  etwPreisCentJeM2: {
    wert: Math.round((pw('welt.bund.etwPreisJeM2') * pw('welt.lagefaktor.preis.B')) / 10_000),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: 'welt.bund.etwPreisJeM2 × welt.lagefaktor.preis.B',
  },
  mieteCentJeM2: {
    wert: Math.round((pw('welt.bund.mieteJeM2') * pw('welt.lagefaktor.miete.B')) / 10_000),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: 'welt.bund.mieteJeM2 × welt.lagefaktor.miete.B',
  },
};

let zwischen: Welt | undefined;
export function welt(): Welt {
  zwischen ??= baueWelt([BREMERHAVEN, BREMEN]);
  return zwischen;
}
