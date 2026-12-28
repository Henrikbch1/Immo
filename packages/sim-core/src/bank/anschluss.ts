/**
 * Anschlussfinanzierung (02 §2.6, INV-12, 03 S-28, Z15 T4): Optionen am Ende der Zinsbindung mit echten Zahlen. `anschlussOptionen`
 * ist rein und hash-neutral (INV-08): die Vorschau im Assistenten und der Befehl `anschlussWaehlen` rechnen mit derselben Funktion.
 * Fenster: Prolongation und Umschuldung sind in den letzten `bank.anschluss.fenster.1` Monaten wählbar, Forward bis zu
 * `bank.forward.vorlaufMaxMonate` vorher mit Aufschlag. Ohne Entscheidung greift im Monat des Bindungsendes die Standardfolge: die
 * variable Anschlusskondition der Hausbank (Basiszins plus Spread plus Aufschlag). Alle Zinsen sind GESCHÄTZT (LR-18, LR-20).
 */

import { berechneDarlehen, monatsrate, monatszins } from '../kalkulation/darlehen.ts';
import { abgeleitet, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { bestandAusHauptbuch, marktwertVon } from './bestand.ts';
import { beziehung } from './beziehung.ts';
import { basiszins, konditionen, type Zinsbindung } from './konditionen.ts';
import { eigeneBanken } from './profile.ts';
import type { AnschlussOption, AnschlussWahl, Bank, Darlehen } from './typen.ts';

const EINS = 10_000;
const BINDUNGEN: readonly Zinsbindung[] = [5, 10, 15, 20];

export type SperrGrund =
  | 'FENSTER'
  | 'VORLAUF'
  | 'KEINE_ANDERE_BANK'
  | 'LIQUIDITAET'
  | 'VERKAUF_FOLGT'
  | 'KEIN_BINDUNGSENDE';

export interface AnschlussVergleich {
  option: AnschlussOption;
  bankId: string;
  zinsBp: Bp;
  bindungJahre: number;
  /** Rate nach dem Anschluss, gerechnet auf die Restschuld am Bindungsende. */
  rateNeuCent: Cents;
  deltaRateCent: Cents;
  /** Restschuld am Bindungsende der laufenden Bindung (Grundlage der neuen Rate). */
  restschuldBeiEndeCent: Cents;
  /** Restschuld am Ende der neuen Bindung. */
  restschuldNeuEndeCent: Cents;
  /** Cashflow des Objekts je Monat nach dem Anschluss (Kaltmiete minus nicht umlagefähige Kosten minus Rate). */
  cfNeuCent: Cents;
  /** Rate, wenn der Zins um `stress.zins.aufschlagBp` steigt (Stresswert). */
  stressRateCent: Cents;
  /** Zins, bei dem der Cashflow des Objekts null wird. */
  breakEvenZinsBp: Bp;
  kostenCent: Cents;
  verfuegbar: boolean;
  sperrGrund?: SperrGrund;
  explain: Kennzahl;
}

export interface Standardfolge {
  option: 'VARIABEL';
  bankId: string;
  zinsBp: Bp;
  rateNeuCent: Cents;
  /** Monat, in dem sie greift (Monat des Bindungsendes, bei laufender variabler Kondition: sofort). */
  ab: MonthIndex;
}

export interface AnschlussUebersicht {
  darlehenId: string;
  restschuldCent: Cents;
  restschuldBeiEndeCent: Cents;
  monateBisEnde: number;
  /** Stopp-Regel: das Fenster der Nachrichten (12, 6, 3 Monate) ist offen. */
  imFenster: boolean;
  standard: Standardfolge;
  optionen: readonly AnschlussVergleich[];
  /** Verfügbare Option mit der niedrigsten Rate im Stressfall (nur Zinsbindungen); nie vorausgewählt. */
  robusteste: AnschlussOption | null;
}

/** Restschuld am Monat `bis`, wenn das Darlehen unverändert weiterläuft. */
export function restschuldBis(d: Darlehen, monat: MonthIndex, bis: MonthIndex): Cents {
  let rest = d.restschuldCent as number;
  for (let m = monat; m < bis && rest > 0; m++) {
    const zins = monatszins(cents(rest), bp(d.sollzinsBp));
    rest -= Math.min(Math.max(d.rateCent - zins, 0), rest);
  }
  return cents(rest);
}

/** Zinsunterschied einer Bank gegenüber dem Markt: je Bank und Darlehen fest gezogen (Strom `BANK`, INV-10). */
function bankSpreadBp(s: Pick<Spielstand, 'meta'>, bankId: string, darlehenId: string): number {
  return strom(s.meta.seed, 'BANK', bankId, 'anschluss', darlehenId).ganz(
    pw('bank.umschuldung.spreadMinBp'),
    pw('bank.umschuldung.spreadMaxBp'),
  );
}

interface Kontext {
  s: Spielstand;
  d: Darlehen;
  monat: MonthIndex;
  hausbank: Bank;
  restEnde: Cents;
  marktwert: Cents;
  cfVorFinanzierung: number;
  jahre: Zinsbindung;
}

function kontext(s: Spielstand, d: Darlehen, welt: Welt | null, jahreWunsch?: number): Kontext | null {
  const hausbank = s.bank.banken[d.bankId];
  if (!hausbank || d.status !== 'AUSGEZAHLT') return null;
  const monat = s.uhr.monat;
  const restEnde = restschuldBis(d, monat, Math.max(monat, d.bindungEnde) as MonthIndex);
  const index = Object.keys(s.objekte).sort().indexOf(d.objektId);
  const bestand = bestandAusHauptbuch(s, welt);
  const o = index >= 0 ? bestand[index] : undefined;
  const cf = o ? o.nkmIstMonatCent - o.nuKostenMonatCent : 0;
  const j = jahreWunsch ?? d.bindungJahre ?? pw('darlehen.zinsbindung.standard');
  return {
    s,
    d,
    monat,
    hausbank,
    restEnde,
    marktwert: marktwertVon(s, d.objektId, welt),
    cfVorFinanzierung: cf,
    jahre: (BINDUNGEN.includes(j as Zinsbindung) ? j : pw('darlehen.zinsbindung.standard')) as Zinsbindung,
  };
}

/** Zins einer Bank für die Restschuld am Bindungsende: Basiszins der Bindung plus Staffel nach Beleihung plus Zuschläge. */
function zinsFuer(k: Kontext, bank: Bank, jahre: Zinsbindung, zuschlagBp: number): Bp {
  const bw = Math.max(1, roundHalfAwayFromZero((k.marktwert * bank.werte.bwFaktorBp) / EINS));
  const basis = basiszins(aktuellerBauzins(k.s), jahre);
  const { sollzinsBp } = konditionen({
    basisBp: basis,
    beleihungsauslaufBp: Math.floor((k.restEnde * EINS) / bw),
    ueberMarktwert: false,
    vollfinanzierung: false,
  });
  return bp(Math.max(0, sollzinsBp + zuschlagBp + bankSpreadBp(k.s, bank.id, k.d.id)));
}

function vergleich(
  k: Kontext,
  option: AnschlussOption,
  bank: Bank,
  jahre: Zinsbindung,
  zinsBp: Bp,
  kosten: Cents,
  posten: Posten[],
): Omit<AnschlussVergleich, 'verfuegbar' | 'sperrGrund'> {
  const t = k.d.anfTilgungBp;
  const rate = option === 'ABLOESUNG' ? cents(0) : monatsrate(k.restEnde, zinsBp, t);
  const stress =
    option === 'ABLOESUNG' ? cents(0) : monatsrate(k.restEnde, bp(zinsBp + pw('stress.zins.aufschlagBp')), t);
  const neuEnde =
    option === 'ABLOESUNG' || k.restEnde === 0
      ? cents(0)
      : berechneDarlehen({ betrag: k.restEnde, sollzins: zinsBp, anfangstilgung: t, zinsbindungJahre: jahre })
          .restschuldEndeZinsbindung;
  const breakEven =
    k.restEnde === 0 ? 0 : Math.max(0, Math.floor((k.cfVorFinanzierung * 12 * EINS) / k.restEnde) - t);
  const explain = abgeleitet({
    schluessel: 'bank.anschlussRate',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    rundung: 'cent',
    herleitung: [{ schluessel: 'eingabe.rateNeu', op: '+', wert: rate, einheit: 'EUR' }, ...posten],
    vereinfachungen: ['anschlussZinsGeschaetzt'],
  });
  return {
    option,
    bankId: bank.id,
    zinsBp,
    bindungJahre: option === 'ABLOESUNG' ? 0 : jahre,
    rateNeuCent: rate,
    deltaRateCent: cents(rate - k.d.rateCent),
    restschuldBeiEndeCent: k.restEnde,
    restschuldNeuEndeCent: neuEnde,
    cfNeuCent: cents(k.cfVorFinanzierung - rate),
    stressRateCent: stress,
    breakEvenZinsBp: bp(breakEven),
    kostenCent: kosten,
    explain,
  };
}

/** Standardfolge bei Nichtwahl: variable Anschlusskondition der Hausbank. */
export function standardfolge(
  s: Spielstand,
  darlehenId: string,
  welt: Welt | null = null,
): Standardfolge | null {
  const d = Object.hasOwn(s.darlehen, darlehenId) ? s.darlehen[darlehenId] : undefined;
  const k = d ? kontext(s, d, welt) : null;
  if (!d || !k) return null;
  const zins = zinsFuer(
    k,
    k.hausbank,
    pw('bank.anschluss.variabelBasisJahre') as Zinsbindung,
    pw('bank.anschluss.variabelAufschlagBp'),
  );
  return {
    option: 'VARIABEL',
    bankId: k.hausbank.id,
    zinsBp: zins,
    rateNeuCent: monatsrate(k.restEnde, zins, d.anfTilgungBp),
    ab: Math.max(d.bindungEnde, k.monat) as MonthIndex,
  };
}

export function anschlussUebersicht(
  s: Spielstand,
  darlehenId: string,
  welt: Welt | null = null,
  bindungJahre?: number,
): AnschlussUebersicht | null {
  const d = Object.hasOwn(s.darlehen, darlehenId) ? s.darlehen[darlehenId] : undefined;
  const k = d ? kontext(s, d, welt, bindungJahre) : null;
  const std = standardfolge(s, darlehenId, welt);
  if (!d || !k || !std) return null;
  const rest = d.bindungEnde - k.monat;
  const abgelaufen = rest <= 0;
  const fenster = pw('bank.anschluss.fenster.1');
  const imFenster = abgelaufen || rest <= fenster;
  const vorlaufMax = pw('bank.forward.vorlaufMaxMonate');
  const rabatt = beziehung(s, d.bankId).rabattBp;
  const optionen: AnschlussVergleich[] = [];

  const sperre = (grund: SperrGrund | undefined) =>
    grund ? { verfuegbar: false, sperrGrund: grund } : { verfuegbar: true };

  // Prolongation bei der Hausbank (Beziehung wirkt als Rabatt)
  const zProl = zinsFuer(k, k.hausbank, k.jahre, pw('bank.anschluss.prolongationAufschlagBp') - rabatt);
  optionen.push({
    ...vergleich(k, 'PROLONGATION', k.hausbank, k.jahre, zProl, cents(0), []),
    ...sperre(imFenster ? undefined : 'FENSTER'),
  });

  // Umschuldung: beste andere eigene Bank. Die Banken des Vermittlers erreichst du hier nicht selbst (Z24).
  const andere = eigeneBanken(s).filter((b) => b.id !== d.bankId);
  const kostenUmschuldung = cents(
    roundHalfAwayFromZero((k.restEnde * pw('bank.umschuldung.kostenBp')) / EINS),
  );
  if (andere.length === 0) {
    optionen.push({
      ...vergleich(k, 'UMSCHULDUNG', k.hausbank, k.jahre, zProl, kostenUmschuldung, []),
      verfuegbar: false,
      sperrGrund: 'KEINE_ANDERE_BANK',
    });
  } else {
    const best = andere
      .map((b) => ({ b, z: zinsFuer(k, b, k.jahre, 0) }))
      .reduce((a, x) => (x.z < a.z ? x : a));
    optionen.push({
      ...vergleich(k, 'UMSCHULDUNG', best.b, k.jahre, best.z, kostenUmschuldung, []),
      ...sperre(s.konten.giroCent < kostenUmschuldung ? 'LIQUIDITAET' : imFenster ? undefined : 'FENSTER'),
    });
  }

  // Forward: Zins von heute plus Aufschlag je Jahr Vorlauf
  const jahreVorlauf = Math.max(1, Math.ceil(Math.max(0, rest) / 12));
  const zFwd = zinsFuer(k, k.hausbank, k.jahre, pw('bank.forward.aufschlagJeJahrBp') * jahreVorlauf);
  optionen.push({
    ...vergleich(k, 'FORWARD', k.hausbank, k.jahre, zFwd, cents(0), []),
    ...sperre(abgelaufen ? 'KEIN_BINDUNGSENDE' : rest > vorlaufMax ? 'VORLAUF' : undefined),
  });

  // Ablösung aus eigenem Geld am Bindungsende
  optionen.push({
    ...vergleich(k, 'ABLOESUNG', k.hausbank, 5, bp(0), cents(0), []),
    ...sperre(s.konten.giroCent < k.restEnde ? 'LIQUIDITAET' : imFenster ? undefined : 'FENSTER'),
  });

  // Verkauf folgt mit dem Verkaufsprozess (Z16)
  optionen.push({
    ...vergleich(k, 'VERKAUF', k.hausbank, 5, bp(0), cents(0), []),
    verfuegbar: false,
    sperrGrund: 'VERKAUF_FOLGT',
  });

  const kandidaten = optionen.filter(
    (o) =>
      o.verfuegbar && (o.option === 'PROLONGATION' || o.option === 'UMSCHULDUNG' || o.option === 'FORWARD'),
  );
  // Einmalige Kosten zählen verteilt auf die Stressrate (Vergleich in ganzen Cent mal Verteilmonate, ohne Division).
  const verteilung = pw('bank.anschluss.kostenVerteilungMonate');
  const last = (x: AnschlussVergleich) => x.stressRateCent * verteilung + x.kostenCent;
  const robusteste = kandidaten.length
    ? kandidaten.reduce((a, x) => (last(x) < last(a) ? x : a)).option
    : null;
  return {
    darlehenId,
    restschuldCent: d.restschuldCent,
    restschuldBeiEndeCent: k.restEnde,
    monateBisEnde: rest,
    imFenster,
    standard: std,
    optionen,
    robusteste,
  };
}

/** Plan-Signatur: die Optionen eines Darlehens (Vorschau und Befehl rechnen mit derselben Funktion). */
export function anschlussOptionen(
  s: Spielstand,
  darlehenId: string,
  welt: Welt | null = null,
): readonly AnschlussVergleich[] {
  return anschlussUebersicht(s, darlehenId, welt)?.optionen ?? [];
}

/** Die Wahl `option` mit `bindungJahre` in den Bedingungen von heute (fest vereinbart), oder null, wenn nicht verfügbar. */
export function anschlussWahlFuer(
  s: Spielstand,
  darlehenId: string,
  option: AnschlussWahl['option'],
  bindungJahre: number | undefined,
  welt: Welt | null = null,
): { wahl: AnschlussWahl; vergleich: AnschlussVergleich } | { fehler: SperrGrund | 'UNBEKANNT' } {
  const d = Object.hasOwn(s.darlehen, darlehenId) ? s.darlehen[darlehenId] : undefined;
  const k = d ? kontext(s, d, welt) : null;
  if (!d || !k) return { fehler: 'UNBEKANNT' };
  const u = anschlussUebersicht(s, darlehenId, welt, bindungJahre);
  const v = u?.optionen.find((o) => o.option === option);
  if (!v) return { fehler: 'UNBEKANNT' };
  if (!v.verfuegbar) return { fehler: v.sperrGrund ?? 'UNBEKANNT' };
  return {
    wahl: { option, bankId: v.bankId, zinsBp: v.zinsBp, bindungJahre: v.bindungJahre, gewaehlt: s.uhr.monat },
    vergleich: v,
  };
}
