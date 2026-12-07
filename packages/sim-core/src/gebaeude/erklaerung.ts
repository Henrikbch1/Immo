/** Rechenwege des Bauteilplans für die Erklär-Karte (`explain()`, O-01). */
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import type { Bauteilplan } from './bauteile.ts';

/** `building.plan.jahresbedarf` (Summe der Bauteile), je Bauteil `building.plan.<TYP>` und die Plausibilitätsgrenzen. */
export function bauteilplanErklaerung(plan: Bauteilplan): Record<string, Kennzahl> {
  const jeBauteil = plan.zeilen.map((z) => ({
    typ: z.typ,
    k: abgeleitet({
      schluessel: `building.plan.${z.typ}`,
      einheit: 'EUR',
      zeitbezug: 'JAHR',
      rechenart: 'quotient',
      rundung: 'cent',
      herleitung: [
        eingabe('kosten', z.kostenCent, 'EUR', '+'),
        eingabe('restnutzungJahre', z.restnutzungJahreGerechnet, 'JAHRE', '÷'),
      ],
    }),
  }));
  const gesamt = abgeleitet({
    schluessel: 'building.plan.jahresbedarf',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: jeBauteil.map((j) => aus(j.k)),
    aus: jeBauteil.map((j) => j.k),
  });
  const iibv = abgeleitet({
    schluessel: 'building.plan.iibv',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [eingabe('iibvJahr', plan.iibvCent, 'EUR', '+')],
    vereinfachungen: ['iibv.nurOrientierung'],
  });
  const petersche = abgeleitet({
    schluessel: 'building.plan.petersche',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [eingabe('peterscheJahr', plan.peterscheCent, 'EUR', '+')],
    vereinfachungen: ['petersche.faustregel'],
  });
  const alle = [...jeBauteil.map((j) => j.k), gesamt, iibv, petersche];
  return Object.fromEntries(alle.map((k) => [k.schluessel, k]));
}
