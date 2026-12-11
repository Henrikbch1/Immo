/**
 * Aufbereitung des Anschluss-Assistenten (S-28, AK-S28-3): Optionen mit Δ Rate, Cashflow danach und Stresswert, die
 * Standardfolge mit Datum und ein Satz je Option, nur aus Zahlen gebaut. Reine Funktionen über `anschlussUebersicht`.
 */
import {
  type AnschlussOption,
  type AnschlussUebersicht,
  type AnschlussVergleich,
  anschlussUebersicht,
  type Darlehen,
  type Kennzahl,
  pw,
  type SperrGrund,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { ANSCHLUSS_OPTION_IM_SATZ, euro, euroMitVorzeichen, monatLang } from '../../../spiel/texte.ts';
import { bankName } from '../../finanzierung/ansicht.ts';

export const OPTION_NAME: Readonly<Record<AnschlussOption, string>> = {
  PROLONGATION: 'Prolongation bei deiner Bank',
  UMSCHULDUNG: 'Umschuldung zu einer anderen Bank',
  FORWARD: 'Forward-Darlehen',
  ABLOESUNG: 'Ablösung aus eigenem Geld',
  VERKAUF: 'Objekt verkaufen',
};

export const BINDUNG_WAHL: readonly number[] = [5, 10, 15, 20];

export function sperrText(grund: SperrGrund, restEndeCent: number): string {
  switch (grund) {
    case 'FENSTER':
      return `Erst in den letzten ${pw('bank.anschluss.fenster.1')} Monaten vor dem Ende der Zinsbindung möglich.`;
    case 'VORLAUF':
      return `Ein Forward-Darlehen geht höchstens ${pw('bank.forward.vorlaufMaxMonate')} Monate vor dem Ende der Zinsbindung.`;
    case 'KEINE_ANDERE_BANK':
      return 'Im Spiel gibt es keine andere Bank für eine Umschuldung.';
    case 'LIQUIDITAET':
      return `Dafür fehlt Geld auf dem Konto. Du brauchst ${euro(restEndeCent, true)}.`;
    case 'VERKAUF_FOLGT':
      return 'Verkaufen geht im Verkauf-Assistenten des Objekts: im Objekt unter Überblick bei „Verkaufen“. Dort siehst du auch, was dir nach der Restschuld bleibt.';
    case 'KEIN_BINDUNGSENDE':
      return 'Das Ende der Zinsbindung ist schon erreicht. Ein Forward gibt es nur davor.';
  }
}

export interface OptionZeile {
  option: AnschlussOption;
  name: string;
  verfuegbar: boolean;
  sperre: string | null;
  bankName: string;
  zinsBp: number;
  bindungJahre: number;
  rateNeuCent: number;
  deltaRateCent: number;
  cfNeuCent: number;
  stressRateCent: number;
  kostenCent: number;
  restschuldNeuEndeCent: number;
  /** Ein Satz aus den Zahlen: was die Option bedeutet. */
  satz: string;
  robust: boolean;
  erklaerung: Kennzahl;
}

export interface AnschlussAnsicht {
  darlehenId: string;
  objektId: string;
  bindungEnde: number;
  monateBisEnde: number;
  abgelaufen: boolean;
  imFenster: boolean;
  rateAltCent: number;
  zinsAltBp: number;
  restschuldBeiEndeCent: number;
  stressAufschlagBp: number;
  standardSatz: string;
  /** Bereits gewählt: die Wahl steht fest. */
  gewaehlt: { option: AnschlussOption; satz: string } | null;
  bindungJahre: number;
  optionen: OptionZeile[];
}

function satzFuer(v: AnschlussVergleich, d: Darlehen): string {
  if (v.option === 'VERKAUF') return 'Du verkaufst das Objekt und zahlst das Darlehen aus dem Erlös zurück.';
  if (v.option === 'ABLOESUNG')
    return `Du zahlst ${euro(v.restschuldBeiEndeCent, true)} aus deinem Konto zurück. Danach gibt es keine Rate mehr.`;
  const aenderung =
    v.deltaRateCent === 0
      ? 'Die Rate bleibt gleich'
      : v.deltaRateCent > 0
        ? `Die Rate steigt um ${euro(v.deltaRateCent, true)}`
        : `Die Rate sinkt um ${euro(-v.deltaRateCent, true)}`;
  const kosten = v.kostenCent > 0 ? ` Dazu kommen ${euro(v.kostenCent, true)} Kosten.` : '';
  return `${aenderung} auf ${euro(v.rateNeuCent, true)} im Monat (jetzt ${euro(d.rateCent, true)}). Das Objekt bringt danach ${euroMitVorzeichen(v.cfNeuCent, true)} im Monat.${kosten}`;
}

export function anschlussAnsicht(
  s: Spielstand,
  darlehenId: string,
  welt: Welt | null,
  bindungJahre?: number,
): AnschlussAnsicht | null {
  const d = Object.hasOwn(s.darlehen, darlehenId) ? s.darlehen[darlehenId] : undefined;
  if (d?.status !== 'AUSGEZAHLT') return null;
  const jahre = bindungJahre ?? d.bindungJahre ?? 10;
  const u: AnschlussUebersicht | null = anschlussUebersicht(s, darlehenId, welt, jahre);
  if (!u) return null;
  const std = u.standard;
  const optionen = u.optionen.map<OptionZeile>((v) => ({
    option: v.option,
    name: OPTION_NAME[v.option],
    verfuegbar: v.verfuegbar,
    sperre: v.sperrGrund
      ? sperrText(v.sperrGrund, v.option === 'UMSCHULDUNG' ? v.kostenCent : v.restschuldBeiEndeCent)
      : null,
    bankName: bankName(v.bankId),
    zinsBp: v.zinsBp,
    bindungJahre: v.bindungJahre,
    rateNeuCent: v.rateNeuCent,
    deltaRateCent: v.deltaRateCent,
    cfNeuCent: v.cfNeuCent,
    stressRateCent: v.stressRateCent,
    kostenCent: v.kostenCent,
    restschuldNeuEndeCent: v.restschuldNeuEndeCent,
    satz: satzFuer(v, d),
    robust: u.robusteste === v.option,
    erklaerung: v.explain,
  }));
  const wahl = d.anschluss;
  const gewaehlt = wahl
    ? {
        option: wahl.option as AnschlussOption,
        satz:
          wahl.option === 'ABLOESUNG'
            ? `Du hast ${ANSCHLUSS_OPTION_IM_SATZ.ABLOESUNG} gewählt, vereinbart im ${monatLang(wahl.gewaehlt)}. Die Restschuld wird im ${monatLang(d.bindungEnde)} von deinem Girokonto gezahlt, wenn es reicht.`
            : `Du hast ${ANSCHLUSS_OPTION_IM_SATZ[wahl.option]} gewählt: ${formatProzentAusBp(wahl.zinsBp, 2)} Zins für ${wahl.bindungJahre} Jahre, vereinbart im ${monatLang(wahl.gewaehlt)}. Die Wahl gilt ab ${monatLang(d.bindungEnde)}.`,
      }
    : null;
  return {
    darlehenId,
    objektId: d.objektId,
    bindungEnde: d.bindungEnde,
    monateBisEnde: u.monateBisEnde,
    abgelaufen: u.monateBisEnde <= 0,
    imFenster: u.imFenster,
    rateAltCent: d.rateCent,
    zinsAltBp: d.sollzinsBp,
    restschuldBeiEndeCent: u.restschuldBeiEndeCent,
    stressAufschlagBp: pw('stress.zins.aufschlagBp'),
    standardSatz:
      u.monateBisEnde > 0
        ? `Wenn du nichts wählst, läuft dein Darlehen ab ${monatLang(d.bindungEnde)} mit der variablen Kondition deiner Bank weiter: ${formatProzentAusBp(std.zinsBp, 2)} Zins, Rate ${euro(std.rateNeuCent, true)} im Monat statt ${euro(d.rateCent, true)}.`
        : `Dein Darlehen läuft mit der variablen Kondition deiner Bank: ${formatProzentAusBp(std.zinsBp, 2)} Zins, Rate ${euro(std.rateNeuCent, true)} im Monat.`,
    gewaehlt,
    bindungJahre: jahre,
    optionen,
  };
}

/** Metriken der Vergleichszeilen; mit „Nur Unterschiede“ bleiben die, deren Werte sich zwischen den Optionen unterscheiden. */
export interface Metrik {
  id: string;
  titel: string;
  wert: (o: OptionZeile) => string;
}

export function metriken(stressBp: number): Metrik[] {
  return [
    { id: 'zins', titel: 'Zins', wert: (o) => formatProzentAusBp(o.zinsBp, 2) },
    { id: 'rate', titel: 'Rate im Monat', wert: (o) => euro(o.rateNeuCent, true) },
    { id: 'delta', titel: 'Änderung der Rate', wert: (o) => euroMitVorzeichen(o.deltaRateCent, true) },
    { id: 'cf', titel: 'Cashflow des Objekts im Monat', wert: (o) => euro(o.cfNeuCent, true) },
    {
      id: 'stress',
      titel: `Rate bei ${formatProzentAusBp(stressBp, 2)} mehr Zins`,
      wert: (o) => euro(o.stressRateCent, true),
    },
    { id: 'kosten', titel: 'Kosten', wert: (o) => euro(o.kostenCent, true) },
    {
      id: 'rest',
      titel: 'Restschuld nach der neuen Bindung',
      wert: (o) => euro(o.restschuldNeuEndeCent, true),
    },
  ];
}

export function nurUnterschiede(zeilen: readonly OptionZeile[], m: readonly Metrik[]): Metrik[] {
  const verfuegbar = zeilen.filter((z) => z.verfuegbar);
  if (verfuegbar.length < 2) return [...m];
  return m.filter((x) => new Set(verfuegbar.map((z) => x.wert(z))).size > 1);
}
