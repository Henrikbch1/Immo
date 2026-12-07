/**
 * Rechenwege des WEG-Bereichs für die Erklär-Karte (O-01, `explain()`): Hausgeld als Summe der Positionen, jede
 * Position als Plan der Gemeinschaft mal Miteigentumsanteil; Anteil an der Rücklage als Stand mal Miteigentumsanteil.
 */
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { hausgeld, istUmlagefaehig } from './hausgeld.ts';
import type { EigentuemerId, Weg } from './typen.ts';

/** Kennzahlen `weg.hausgeld`, `weg.hausgeld.umlagefaehig`, `weg.hausgeld.pos.<Art>` und `weg.ruecklage.anteil`. */
export function wegErklaerung(weg: Weg, eigentuemer: EigentuemerId = 'SPIELER'): Record<string, Kennzahl> {
  const meaBp = weg.einheiten.find((x) => x.eigentuemer === eigentuemer)?.meaBp ?? 0;
  const mea = eingabe('mea', meaBp, 'BP', '×');
  const plan = hausgeld(weg, eigentuemer).map(({ position }) => ({
    art: position.art,
    k: abgeleitet({
      schluessel: `weg.hausgeld.pos.${position.art}`,
      einheit: 'EUR',
      zeitbezug: 'MONAT',
      rechenart: 'produkt',
      rundung: 'cent',
      herleitung: [eingabe('planGesamtMonat', position.gesamtMonatCent, 'EUR', '+'), mea],
    }),
  }));
  const positionen = plan.map((p) => p.k);
  const summe = (schluessel: string, teile: Kennzahl[]) =>
    abgeleitet({
      schluessel,
      einheit: 'EUR',
      zeitbezug: 'MONAT',
      rechenart: 'summe',
      herleitung: teile.map((k) => aus(k)),
      aus: teile,
    });
  const gesamt = summe('weg.hausgeld', positionen);
  const umlagef = summe(
    'weg.hausgeld.umlagefaehig',
    plan.filter((p) => istUmlagefaehig(p.art)).map((p) => p.k),
  );
  const ruecklage = abgeleitet({
    schluessel: 'weg.ruecklage.anteil',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [eingabe('ruecklageGesamt', weg.ruecklageCent, 'EUR', '+'), mea],
  });
  const alle = [...positionen, gesamt, umlagef, ruecklage];
  return Object.fromEntries(alle.map((k) => [k.schluessel, k]));
}
