/**
 * Nettovermögen aus Spielersicht (03 S-03): Girokonto plus Mitte des Marktwertbands aller Objekte minus Restschulden.
 * Der wahre Wert bleibt verdeckt (INV-09); die Mitte des Bands ist der Modellwert. Treuhandgelder (Kautionen) zählen nicht.
 */
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { objektDetail, objektIds } from './objektDetail.ts';

export function nettovermoegen(s: Spielstand, welt: Welt): Kennzahl {
  let marktwerte = 0;
  let schulden = 0;
  for (const id of objektIds(s)) {
    const d = objektDetail(s, welt, id);
    marktwerte += roundHalfAwayFromZero((d.marktwert.vonCent + d.marktwert.bisCent) / 2);
    schulden += d.restschuldCent;
  }
  return abgeleitet({
    schluessel: 'nettovermoegen',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    rundung: 'cent',
    herleitung: [
      eingabe('girokonto', s.konten.giroCent, 'EUR'),
      eingabe('marktwerte', marktwerte, 'EUR'),
      eingabe('restschulden', schulden, 'EUR', '−'),
    ],
  });
}
