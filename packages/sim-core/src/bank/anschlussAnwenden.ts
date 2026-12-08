/**
 * Wirkung einer Anschlussfinanzierung auf ein Darlehen (Z15 T4): ein gewählter Anschluss, die Standardfolge oder die Ablösung.
 * Rein: liefert das neue Darlehen und die Buchungen. Der Befehl bucht sie sofort, der Schritt B06 über `buche`. Darlehensarten
 * bucht nur die Bank (INV-05); die Buchungen tragen `ursache.typ = 'BEFEHL'`, damit der Kapitaldienst im Bankbestand sie nicht
 * als laufende Rate liest.
 */
import { monatsrate } from '../kalkulation/darlehen.ts';
import { type Bp, bp, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { BuchungsEingabe } from '../zeit/engine.ts';
import type { AnschlussWahl, Darlehen } from './typen.ts';

const ursache = { typ: 'BEFEHL', id: 'anschlussWaehlen' } as const;

export interface AnschlussWirkung {
  darlehen: Darlehen;
  buchungen: BuchungsEingabe[];
}

function bezug(d: Darlehen) {
  return { darlehenId: d.id, dealId: d.dealId, objektId: d.objektId, ursache };
}

/** Neue Kondition (Prolongation, Umschuldung, Forward oder variable Standardfolge) ab `monat`. */
export function neueKondition(
  d: Darlehen,
  monat: MonthIndex,
  kond: {
    option: AnschlussWahl['option'] | 'VARIABEL';
    bankId: string;
    zinsBp: Bp;
    bindungJahre: number;
    gewaehlt?: MonthIndex;
  },
): AnschlussWirkung {
  const R = d.restschuldCent;
  const rate = monatsrate(R, kond.zinsBp, d.anfTilgungBp);
  const buchungen: BuchungsEingabe[] = [];
  const historie = [
    ...(d.anschlussHistorie ?? []),
    {
      monat,
      option: kond.option === 'VARIABEL' ? ('PROLONGATION' as const) : kond.option,
      zinsBp: kond.zinsBp,
      bankId: kond.bankId,
    },
  ];
  const { anschluss: _a, variabel: _v, ...rest } = d;
  void _a;
  void _v;
  if (kond.option === 'VARIABEL') {
    return {
      darlehen: {
        ...rest,
        sollzinsBp: kond.zinsBp,
        rateCent: rate,
        variabel: true,
        anschlussHistorie: historie,
      },
      buchungen,
    };
  }
  if (kond.option === 'UMSCHULDUNG') {
    const kosten = cents(roundHalfAwayFromZero((R * pw('bank.umschuldung.kostenBp')) / 10_000));
    if (kosten > 0) buchungen.push({ art: 'ZINS_DARLEHEN', betragCent: -kosten, ...bezug(d) });
    const { stGenutztCent: _s, ...ohneSt } = rest;
    void _s;
    return {
      darlehen: {
        ...ohneSt,
        bankId: kond.bankId,
        ursprungCent: R,
        auszahlung: monat,
        vereinbart: kond.gewaehlt ?? monat,
        sollzinsBp: kond.zinsBp,
        rateCent: rate,
        bindungEnde: (monat + kond.bindungJahre * 12) as MonthIndex,
        bindungJahre: kond.bindungJahre,
        anschlussHistorie: historie,
      },
      buchungen,
    };
  }
  return {
    darlehen: {
      ...rest,
      vereinbart: kond.gewaehlt ?? monat,
      sollzinsBp: kond.zinsBp,
      rateCent: rate,
      bindungEnde: (monat + kond.bindungJahre * 12) as MonthIndex,
      bindungJahre: kond.bindungJahre,
      anschlussHistorie: historie,
    },
    buchungen,
  };
}

/** Ablösung aus eigenem Geld: Restschuld zurückzahlen, wenn der Giro reicht. */
export function abloesung(d: Darlehen, giroCent: number, monat: MonthIndex): AnschlussWirkung | null {
  if (giroCent < d.restschuldCent) return null;
  const historie = [
    ...(d.anschlussHistorie ?? []),
    { monat, option: 'ABLOESUNG' as const, zinsBp: bp(0), bankId: d.bankId },
  ];
  const { anschluss: _a, ...rest } = d;
  void _a;
  return {
    darlehen: { ...rest, restschuldCent: cents(0), status: 'ABGELOEST', anschlussHistorie: historie },
    buchungen: d.restschuldCent > 0 ? [{ art: 'TILGUNG', betragCent: -d.restschuldCent, ...bezug(d) }] : [],
  };
}
