/**
 * Aufbereitung für Kredite (S-28): Zeilen mit Sondertilgungsrecht, Bindungskalender mit Klumpenhinweis, Tilgungsplan in
 * Jahren mit Monaten, Vorschau der Sondertilgung. Reine Funktionen über Kernsichten; die Zahlen kommen aus `sim-core`.
 */
import {
  type AnschlussOption,
  befehl,
  bp,
  type Cents,
  cents,
  type Darlehen,
  type DarlehenBefehl,
  darlehenFehler,
  type Kennzahl,
  kostenlosAb,
  type MonthIndex,
  monatszins,
  restschuldBis,
  type Spielstand,
  sondertilgungPruefung,
  stFrei,
  stRecht,
  type Welt,
} from '@immo/sim-core';
import { kreditAnsicht } from '../finanzen/ansicht.ts';

export interface KreditZeile {
  id: string;
  objektId: string;
  ursprungCent: Cents;
  restschuldCent: Cents;
  sollzinsBp: number;
  rateCent: Cents;
  bindungEnde: MonthIndex;
  monateBisEnde: number;
  /** Jahresrecht der Sondertilgung, im laufenden Darlehensjahr genutzt und noch frei. */
  stRechtCent: Cents;
  stGenutztCent: Cents;
  stFreiCent: Cents;
  /** Ab diesem Monat ist eine Rückzahlung ohne Entschädigung möglich. */
  kostenlosAb: MonthIndex;
  gewaehlt: AnschlussOption | null;
}

export interface Bindungsjahr {
  jahr: number;
  anzahl: number;
  ids: string[];
  /** „3 Darlehen enden 2029“, bei mehr als einem Darlehen im Jahr der Klumpenhinweis. */
  satz: string;
  klumpen: boolean;
}

export interface KreditUebersicht {
  zeilen: KreditZeile[];
  summe: { ursprungCent: number; restschuldCent: number; rateCent: number; stFreiCent: number };
  bindungen: Bindungsjahr[];
}

export function jahrVonMonat(m: MonthIndex): number {
  return 2000 + Math.floor(m / 12);
}

export function bindungSatz(jahr: number, anzahl: number): string {
  return anzahl === 1 ? `1 Darlehen endet ${jahr}` : `${anzahl} Darlehen enden ${jahr}`;
}

export function kreditUebersicht(s: Spielstand): KreditUebersicht {
  const alt = kreditAnsicht(s);
  const zeilen = alt.darlehen.map<KreditZeile>((v) => {
    const d = s.darlehen[v.id] as Darlehen;
    return {
      id: v.id,
      objektId: v.objektId,
      ursprungCent: v.ursprungCent,
      restschuldCent: v.restschuldCent,
      sollzinsBp: v.sollzinsBp,
      rateCent: v.rateCent,
      bindungEnde: v.bindungEnde,
      monateBisEnde: Math.max(0, v.bindungEnde - s.uhr.monat),
      stRechtCent: stRecht(d),
      stGenutztCent: cents(d.stGenutztCent ?? 0),
      stFreiCent: stFrei(d),
      kostenlosAb: kostenlosAb(d),
      gewaehlt: d.anschluss?.option ?? null,
    };
  });
  const bindungen = alt.bindungskalender.map<Bindungsjahr>((j) => ({
    ...j,
    satz: bindungSatz(j.jahr, j.anzahl),
    klumpen: j.anzahl > 1,
  }));
  return {
    zeilen,
    summe: {
      ...alt.summe,
      stFreiCent: zeilen.reduce((a, z) => a + z.stFreiCent, 0),
    },
    bindungen,
  };
}

export interface PlanMonat {
  monat: MonthIndex;
  zinsCent: Cents;
  tilgungCent: Cents;
  restschuldCent: Cents;
}

export interface PlanJahr {
  jahr: number;
  zinsCent: Cents;
  tilgungCent: Cents;
  restschuldCent: Cents;
  monate: PlanMonat[];
}

/**
 * Tilgungsplan ab dem laufenden Monat bis zum Ende der Zinsbindung, nach Kalenderjahren mit Monaten zum Aufklappen.
 * Rechnet wie der Kern: Zins auf die Restschuld, Rest der Rate tilgt (Zins plus Tilgung ergibt die Rate, AK-S28-2).
 */
export function tilgungsplan(d: Darlehen, ab: MonthIndex, restCent: Cents = d.restschuldCent): PlanJahr[] {
  const bis = Math.max(ab, d.bindungEnde);
  const jahre: PlanJahr[] = [];
  let rest: number = restCent;
  for (let m = ab; m < bis && rest > 0; m++) {
    const zins = monatszins(cents(rest), bp(d.sollzinsBp));
    const tilgung = Math.min(Math.max(d.rateCent - zins, 0), rest);
    rest -= tilgung;
    const jahr = jahrVonMonat(m as MonthIndex);
    let zeile = jahre.at(-1);
    if (!zeile || zeile.jahr !== jahr) {
      zeile = { jahr, zinsCent: cents(0), tilgungCent: cents(0), restschuldCent: cents(rest), monate: [] };
      jahre.push(zeile);
    }
    zeile.zinsCent = cents(zeile.zinsCent + zins);
    zeile.tilgungCent = cents(zeile.tilgungCent + tilgung);
    zeile.restschuldCent = cents(rest);
    zeile.monate.push({
      monat: m as MonthIndex,
      zinsCent: cents(zins),
      tilgungCent: cents(tilgung),
      restschuldCent: cents(rest),
    });
  }
  return jahre;
}

/** Restschuld je Jahresende ab jetzt (Index 0 = jetzt) für das Liniendiagramm, ohne und mit Sondertilgung. */
export function restschuldKurve(d: Darlehen, ab: MonthIndex, restCent: Cents = d.restschuldCent): number[] {
  const bis = Math.max(ab, d.bindungEnde);
  const werte: number[] = [restCent];
  let rest: number = restCent;
  for (let m = ab; m < bis; m++) {
    const zins = monatszins(cents(rest), bp(d.sollzinsBp));
    rest -= Math.min(Math.max(d.rateCent - zins, 0), rest);
    if ((m - ab + 1) % 12 === 0 || m === bis - 1) werte.push(rest);
  }
  return werte;
}

function zinsenBis(d: Darlehen, ab: MonthIndex, restCent: Cents): number {
  const bis = Math.max(ab, d.bindungEnde);
  let rest: number = restCent;
  let summe = 0;
  for (let m = ab; m < bis && rest > 0; m++) {
    const zins = monatszins(cents(rest), bp(d.sollzinsBp));
    summe += zins;
    rest -= Math.min(Math.max(d.rateCent - zins, 0), rest);
  }
  return summe;
}

export type SondertilgungFehler = 'BETRAG' | 'UEBER_RECHT' | 'GELD_FEHLT' | 'STATUS';

export interface SondertilgungAnsicht {
  ok: boolean;
  fehler?: SondertilgungFehler;
  /** Teil innerhalb des Rechts (oder nach Ablauf der Bindung) und Teil darüber. */
  freiCent: Cents;
  ueberRechtCent: Cents;
  vfeCent: Cents;
  vfeErklaerung: Kennzahl | null;
  restschuldNeuCent: Cents;
  /** Zinsen bis zum Ende der Zinsbindung, die du dir sparst. */
  zinsersparnisCent: Cents;
  /** Restschuld am Ende der Zinsbindung vorher und nachher. */
  restschuldEndeVorherCent: Cents;
  restschuldEndeNachherCent: Cents;
  /** Konto nach Sondertilgung und Entschädigung. */
  giroNachherCent: Cents;
  /** Prüfschritt O-05: die Reserve-Schwelle wird unterschritten oder es fällt eine Entschädigung an (AK-S28-4). */
  pruefschrittNoetig: boolean;
  unterReserve: boolean;
}

export function sondertilgungAnsicht(
  s: Spielstand,
  darlehenId: string,
  betragCent: number,
  welt: Welt | null,
): SondertilgungAnsicht | null {
  if (!Object.hasOwn(s.darlehen, darlehenId)) return null;
  const d = s.darlehen[darlehenId] as Darlehen;
  const monat = s.uhr.monat;
  const leer: SondertilgungAnsicht = {
    ok: false,
    freiCent: cents(0),
    ueberRechtCent: cents(0),
    vfeCent: cents(0),
    vfeErklaerung: null,
    restschuldNeuCent: d.restschuldCent,
    zinsersparnisCent: cents(0),
    restschuldEndeVorherCent: restschuldBis(d, monat, Math.max(monat, d.bindungEnde) as MonthIndex),
    restschuldEndeNachherCent: restschuldBis(d, monat, Math.max(monat, d.bindungEnde) as MonthIndex),
    giroNachherCent: cents(s.konten.giroCent),
    pruefschrittNoetig: false,
    unterReserve: false,
  };
  if (!Number.isSafeInteger(betragCent) || betragCent <= 0) return { ...leer, fehler: 'BETRAG' };
  const r = sondertilgungPruefung(s, d, betragCent);
  if (!r.ok) {
    return {
      ...leer,
      fehler: r.code === 'UEBER_RECHT' ? 'UEBER_RECHT' : r.code === 'DARLEHEN_STATUS' ? 'STATUS' : 'BETRAG',
    };
  }
  const restNeu = cents(d.restschuldCent - betragCent);
  const giroNachher = cents(s.konten.giroCent - betragCent - r.vfe.betragCent);
  const fehlt = darlehenFehler(
    s,
    befehl(s, { typ: 'sondertilgungVormerken', darlehenId, betragCent }) as DarlehenBefehl,
    welt,
  );
  const unterReserve = giroNachher < s.einstellungen.reserveSchwelleCent;
  const vorher = zinsenBis(d, monat, d.restschuldCent);
  const nachher = zinsenBis(d, monat, restNeu);
  const bisEnde = Math.max(monat, d.bindungEnde) as MonthIndex;
  return {
    ok: fehlt === null,
    ...(fehlt ? { fehler: 'GELD_FEHLT' as const } : {}),
    freiCent: r.freiCent,
    ueberRechtCent: r.ueberRechtCent,
    vfeCent: r.vfe.betragCent,
    vfeErklaerung: r.vfe.betragCent > 0 ? r.vfe.explain : null,
    restschuldNeuCent: restNeu,
    zinsersparnisCent: cents(Math.max(0, vorher - nachher)),
    restschuldEndeVorherCent: restschuldBis(d, monat, bisEnde),
    restschuldEndeNachherCent: restschuldBis({ ...d, restschuldCent: restNeu }, monat, bisEnde),
    giroNachherCent: giroNachher,
    pruefschrittNoetig: unterReserve || r.vfe.betragCent > 0,
    unterReserve,
  };
}
