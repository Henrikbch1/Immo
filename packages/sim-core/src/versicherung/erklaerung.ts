/** Rechenweg der Leistung einer Deckungsentscheidung (`explain()`, O-01): (Schaden − Selbstbehalt) × Quote. */
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import type { DeckungsErgebnis, Schadenfall } from './typen.ts';

export function deckungsErklaerung(schaden: Schadenfall, d: DeckungsErgebnis): Record<string, Kennzahl> {
  const netto = abgeleitet({
    schluessel: 'insurance.schaden.netto',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [
      eingabe('schaden', schaden.betragCent, 'EUR', '+'),
      eingabe('selbstbehalt', d.selbstbehaltCent, 'EUR', '−'),
    ],
  });
  const leistung = abgeleitet({
    schluessel: 'insurance.leistung',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      { schluessel: netto.schluessel, op: '×', wert: Math.max(0, netto.wert), einheit: 'EUR' },
      eingabe('quote', d.quoteBp, 'BP', '×'),
    ],
    aus: [netto],
  });
  return { [netto.schluessel]: netto, [leistung.schluessel]: leistung };
}
