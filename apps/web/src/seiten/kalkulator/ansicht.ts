import {
  ALLE_PARAMETER,
  type Annahmen,
  BEISPIELOBJEKT,
  type BierdeckelStufe,
  type Bundesland,
  eur,
  type Kalkulation,
  type KalkulationsEingabe,
  type Kennzahl as KennzahlDaten,
  kalkuliere,
  type MonthIndex,
  PARAMETER,
  prozent,
  pruefsumme,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { gueltig } from '../../komponenten/Zahlenfeld.tsx';

export const LAENDER: Record<Bundesland, string> = {
  BW: 'Baden-Württemberg',
  BY: 'Bayern',
  BE: 'Berlin',
  BB: 'Brandenburg',
  HB: 'Bremen',
  HH: 'Hamburg',
  HE: 'Hessen',
  MV: 'Mecklenburg-Vorpommern',
  NI: 'Niedersachsen',
  NW: 'Nordrhein-Westfalen',
  RP: 'Rheinland-Pfalz',
  SL: 'Saarland',
  SN: 'Sachsen',
  ST: 'Sachsen-Anhalt',
  SH: 'Schleswig-Holstein',
  TH: 'Thüringen',
};

export const P_ZINS = PARAMETER['darlehen.sollzins.beispiel2026'];
export const P_TILGUNG = PARAMETER['darlehen.anfangstilgung.standard'];
export const P_MAKLER = ALLE_PARAMETER['knk.makler.kaeuferSatz'];

export const euroText = (c: number) => formatZahl(c / 100, c % 100 === 0 ? 0 : 2);
export const prozentText = (bp: number) => formatZahl(bp / 100, bp % 100 === 0 ? 1 : 2);

/** Eingabestand des Kalkulators: alle Felder als Text, wie sie im Formular stehen. */
export interface KalkulatorEingabe {
  kaufpreis: string;
  flaeche: string;
  miete: string;
  hausgeld: string;
  nichtUmlagefaehig: string;
  land: Bundesland;
  baujahr: string;
  aufzug: boolean;
  mitMakler: boolean;
  maklerSatz: string;
  eigenkapital: string;
  zins: string;
  tilgung: string;
}

/** Formularstand aus einem Objekt (z. B. Spielobjekt aus Z6). */
export function eingabeAusObjekt(o: KalkulationsEingabe): KalkulatorEingabe {
  return {
    kaufpreis: euroText(o.kaufpreis),
    flaeche: formatZahl(o.flaeche),
    miete: euroText(o.mieteMonat),
    hausgeld: euroText(o.hausgeldMonat),
    nichtUmlagefaehig: euroText(o.hausgeldNichtUmlagefaehigMonat),
    land: o.bundesland,
    baujahr: String(o.baujahr),
    aufzug: o.aufzug === true,
    mitMakler: o.maklerSatz != null,
    maklerSatz: prozentText(o.maklerSatz ?? P_MAKLER.wert),
    eigenkapital: euroText(o.eigenkapital),
    zins: prozentText(o.sollzins),
    tilgung: prozentText(o.anfangstilgung),
  };
}

/** Startstand der Seite: Beispielobjekt mit Beispielzins und Standardtilgung aus der Parameter-Registry. */
export const BEISPIEL_EINGABE: KalkulatorEingabe = {
  ...eingabeAusObjekt(BEISPIELOBJEKT),
  zins: prozentText(P_ZINS.wert),
  tilgung: prozentText(P_TILGUNG.wert),
};

export type Ton = 'critical' | 'warning' | 'positive' | 'info';

export const AMPEL: Record<BierdeckelStufe, { titel: string; text: string; ton: Ton; schwelle: string }> = {
  unter: {
    titel: 'Unter 5 %',
    text: 'Laut Faustregel lohnt ein genauerer Blick meist erst ab etwa 5 % Bruttorendite.',
    ton: 'critical',
    schwelle: 'kalk.bierdeckel.genauerBlick',
  },
  genauerBlick: {
    titel: '5 bis unter 6 %',
    text: 'Ein genauerer Blick lohnt sich. Die Vollkalkulation zeigt, ob es trägt.',
    ton: 'warning',
    schwelle: 'kalk.bierdeckel.genauerBlick',
  },
  selbsttragend: {
    titel: '6 bis unter 8 %',
    text: 'Typischer Bereich für Objekte, die sich selbst tragen können.',
    ton: 'positive',
    schwelle: 'kalk.bierdeckel.selbsttragend',
  },
  hoch: {
    titel: '8 bis unter 10 %',
    text: 'Hohe Bruttorendite. Sie garantiert keinen positiven Cashflow. Prüfe Lage, Zustand und Kosten genau.',
    ton: 'positive',
    schwelle: 'kalk.bierdeckel.hoch',
  },
  selten: {
    titel: '10 % und mehr',
    text: 'Sehr selten. Finde heraus, warum das Objekt so günstig ist.',
    ton: 'info',
    schwelle: 'kalk.bierdeckel.selten',
  },
};

export interface KaskadeZeile {
  op: string;
  k: KennzahlDaten;
  titel?: string;
  summe?: boolean;
}

export interface ErgebnisAnsicht {
  /** Die geprüfte Rechenvorgabe, aus der `r` entstand (für Höchstpreis und weitere Rechnungen). */
  eingabe: KalkulationsEingabe;
  r: Kalkulation;
  hash: string;
  ampel: (typeof AMPEL)[BierdeckelStufe];
  /** Kaufnebenkosten in Basispunkten des Kaufpreises (ohne Nebenkosten). */
  knkAnteilBp: number;
  kaskade: KaskadeZeile[];
}

export interface Ansicht {
  /** Obergrenze für „nicht umlagefähig“: das eingegebene Hausgeld. */
  nichtUmlagefaehigMax: number;
  /** Der Zins entspricht dem Beispielzins aus der Parameter-Registry. */
  zinsIstBeispiel: boolean;
  /** Berechnung, oder null, solange mindestens ein Feld ungültig ist. */
  ergebnis: ErgebnisAnsicht | null;
}

function kaskadeZeilen(r: Kalkulation): KaskadeZeile[] {
  return [
    { op: '', k: r.bierdeckel.jahresmiete, titel: 'Kaltmiete' },
    { op: '−', k: r.nuKostenJahr },
    { op: '=', k: r.kaskade.operativ, summe: true },
    { op: '−', k: r.zinsJahr1, titel: 'Zinsen' },
    { op: '−', k: r.tilgungJahr1, titel: 'Tilgung' },
    { op: '=', k: r.kaskade.nachFinanzierung, summe: true },
    { op: '−', k: r.instandhaltung.jahr },
    { op: '−', k: r.mietausfall },
    { op: '=', k: r.kaskade.liquiditaetNachRuecklagen, summe: true },
  ];
}

/** Prüft die Texteingaben, baut die Kalkulationseingabe und rechnet. Rein, ohne Zustand. */
/**
 * `monat`: Spielmonat (Z20), damit die Grunderwerbsteuer zum Stand des Spiels passt; ohne Monat der aktuelle Satz.
 * `annahmen`: eigene Annahmen aus dem Kauf-Review (Mietausfallquote), sonst die Parameter.
 */
export function kalkulatorAnsicht(e: KalkulatorEingabe, monat?: MonthIndex, annahmen?: Annahmen): Ansicht {
  const hg = gueltig(e.hausgeld, 0, 10_000);
  const zins = gueltig(e.zins, 0, 15);
  const werte = {
    kaufpreis: gueltig(e.kaufpreis, 10_000, 20_000_000),
    flaeche: gueltig(e.flaeche, 10, 2_000),
    miete: gueltig(e.miete, 50, 100_000),
    hausgeld: hg,
    nichtUmlagefaehig: gueltig(e.nichtUmlagefaehig, 0, hg ?? 10_000),
    baujahr: gueltig(e.baujahr, 1800, 2026, true),
    maklerSatz: e.mitMakler ? gueltig(e.maklerSatz, 0, 10) : 0,
    eigenkapital: gueltig(e.eigenkapital, 0, 20_000_000),
    zins,
    tilgung: gueltig(e.tilgung, 0.5, 20),
  };
  const basis = {
    nichtUmlagefaehigMax: hg ?? 10_000,
    zinsIstBeispiel: zins !== null && prozent(zins) === P_ZINS.wert,
  };
  if (Object.values(werte).some((v) => v === null)) return { ...basis, ergebnis: null };

  const eingabe: KalkulationsEingabe = {
    kaufpreis: eur(werte.kaufpreis ?? 0),
    flaeche: werte.flaeche ?? 0,
    mieteMonat: eur(werte.miete ?? 0),
    hausgeldMonat: eur(werte.hausgeld ?? 0),
    hausgeldNichtUmlagefaehigMonat: eur(werte.nichtUmlagefaehig ?? 0),
    bundesland: e.land,
    baujahr: werte.baujahr ?? 0,
    ...(e.aufzug ? { aufzug: true } : {}),
    maklerSatz: e.mitMakler ? prozent(werte.maklerSatz ?? 0) : null,
    eigenkapital: eur(werte.eigenkapital ?? 0),
    sollzins: prozent(werte.zins ?? 0),
    anfangstilgung: prozent(werte.tilgung ?? 0),
    zinsbindungJahre: 10,
    ...(monat === undefined ? {} : { monat }),
    ...(annahmen?.mietausfallBp === undefined ? {} : { mietausfallQuoteBp: annahmen.mietausfallBp }),
  };
  const r = kalkuliere(eingabe);
  return {
    ...basis,
    ergebnis: {
      eingabe,
      r,
      hash: pruefsumme({ eingabe, kennzahlen: r.kennzahlen }),
      ampel: AMPEL[r.bierdeckel.stufe],
      knkAnteilBp: (r.knk.summe.wert * 10_000) / (r.gesamtkosten.wert - r.knk.summe.wert),
      kaskade: kaskadeZeilen(r),
    },
  };
}

/** Rechenvorgabe aus den Texteingaben; `null`, solange ein Feld ungültig ist. */
export function kalkulationsEingabeAus(e: KalkulatorEingabe): KalkulationsEingabe | null {
  return kalkulatorAnsicht(e).ergebnis?.eingabe ?? null;
}
